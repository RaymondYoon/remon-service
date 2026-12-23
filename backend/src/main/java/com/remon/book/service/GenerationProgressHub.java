package com.remon.book.service;

import com.remon.book.ai.StoryStreamListener;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 생성 중인 책의 진행 상황(제목·본문 조각·단계)을 SSE 구독자에게 실시간으로 전달한다.
 *
 * 책마다 지금까지의 제목·본문을 모아 두므로, 생성 도중에 접속(또는 재접속)한 구독자도
 * 먼저 snapshot 으로 현재까지의 내용을 받고 이어서 조각을 받는다.
 *
 * 이벤트: snapshot{step,title,content} · title{title} · delta{text} · reset{} · step{step} · done{} · failed{}
 *
 * 상태는 이 인스턴스의 메모리에만 있다 — 생성 작업과 같은 인스턴스에 연결된 구독자만 조각을 받는다.
 * (다른 인스턴스에 연결됐거나 스트림이 끊긴 클라이언트는 기존 상태 폴링으로 완료를 감지한다)
 */
@Component
public class GenerationProgressHub {

    private static final Logger log = LoggerFactory.getLogger(GenerationProgressHub.class);

    public static final String STEP_TEXT = "TEXT";
    /** 본문이 짧아 보강해서 다시 쓰는 중 (스트림 표시용 — 상태 API 의 step 은 TEXT 그대로) */
    public static final String STEP_REVISE = "REVISE";
    public static final String STEP_IMAGE = "IMAGE";
    public static final String EVENT_DONE = "done";
    public static final String EVENT_FAILED = "failed";

    /** 한 번의 생성이 걸릴 수 있는 최대 시간보다 넉넉하게 */
    private static final Duration EMITTER_TIMEOUT = Duration.ofMinutes(20);
    /** 책 한 권에 동시에 붙을 수 있는 구독 수 (탭 여러 개 + 재접속 여유) */
    private static final int MAX_EMITTERS_PER_BOOK = 3;
    /** 끝났다는 신호 없이 남은 진행 정보(생성 중 삭제된 책 등)를 버리는 기준 */
    private static final Duration ORPHAN_AFTER = Duration.ofMinutes(30);

    private final Map<Long, Progress> progresses = new ConcurrentHashMap<>();

    /** 책 하나의 진행 정보 — 모든 접근은 이 객체를 잠그고 한다 */
    private static final class Progress {
        final long createdAt = System.currentTimeMillis();
        final List<SseEmitter> emitters = new ArrayList<>();
        final StringBuilder content = new StringBuilder();
        String title = "";
        String step = STEP_TEXT;
    }

    /**
     * 구독을 등록하고 지금까지의 내용을 snapshot 으로 보낸다.
     * 호출부는 등록 뒤에 DB 상태를 확인해, 이미 끝난 책이면 {@link #complete} 를 호출해야 한다
     * (등록 직전에 생성이 끝난 경우에도 구독자가 완료 신호를 받도록).
     */
    public SseEmitter subscribe(Long bookId) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT.toMillis());
        Progress progress = progresses.computeIfAbsent(bookId, id -> new Progress());
        synchronized (progress) {
            // 한 책에 연결을 무한히 쌓지 못하게 오래된 구독부터 닫는다
            while (progress.emitters.size() >= MAX_EMITTERS_PER_BOOK) {
                SseEmitter oldest = progress.emitters.remove(0);
                try {
                    oldest.complete();
                } catch (Exception ignored) {
                    // 이미 끊긴 연결
                }
            }
            progress.emitters.add(emitter);
            sendTo(progress, emitter, "snapshot", Map.of(
                    "step", progress.step,
                    "title", progress.title,
                    "content", progress.content.toString()));
        }
        Runnable remove = () -> {
            synchronized (progress) {
                progress.emitters.remove(emitter);
            }
        };
        emitter.onCompletion(remove);
        emitter.onTimeout(emitter::complete);
        emitter.onError(e -> remove.run());
        return emitter;
    }

    /** 생성 작업이 본문 생성기에 넘길 리스너 */
    public StoryStreamListener listenerFor(Long bookId) {
        return new StoryStreamListener() {
            @Override
            public void onTitle(String title) {
                Progress progress = progressOf(bookId);
                synchronized (progress) {
                    progress.title = title;
                    broadcast(progress, "title", Map.of("title", title));
                }
            }

            @Override
            public void onContentDelta(String delta) {
                if (delta == null || delta.isEmpty()) return;
                Progress progress = progressOf(bookId);
                synchronized (progress) {
                    progress.content.append(delta);
                    broadcast(progress, "delta", Map.of("text", delta));
                }
            }

            @Override
            public void onReset() {
                Progress progress = progressOf(bookId);
                synchronized (progress) {
                    progress.title = "";
                    progress.content.setLength(0);
                    broadcast(progress, "reset", Map.of());
                }
            }

            @Override
            public void onRevise() {
                Progress progress = progressOf(bookId);
                synchronized (progress) {
                    progress.step = STEP_REVISE;
                    progress.title = "";
                    progress.content.setLength(0);
                    broadcast(progress, "step", Map.of("step", STEP_REVISE));
                    broadcast(progress, "reset", Map.of());
                }
            }
        };
    }

    public void step(Long bookId, String step) {
        Progress progress = progressOf(bookId);
        synchronized (progress) {
            progress.step = step;
            broadcast(progress, "step", Map.of("step", step));
        }
    }

    /** 생성이 끝났음을 알리고(done / failed) 구독을 닫는다. 여러 번 호출해도 안전하다. */
    public void complete(Long bookId, String event) {
        Progress progress = progresses.remove(bookId);
        if (progress == null) return;
        synchronized (progress) {
            broadcast(progress, event, Map.of());
            List.copyOf(progress.emitters).forEach(SseEmitter::complete);
            progress.emitters.clear();
        }
    }

    /**
     * 프록시가 조용한 연결을 끊지 않도록 주기적으로 주석 이벤트를 보내고,
     * 끝났다는 신호 없이 오래 남은 진행 정보를 정리한다.
     */
    @Scheduled(fixedRate = 15_000)
    public void heartbeat() {
        long orphanBefore = System.currentTimeMillis() - ORPHAN_AFTER.toMillis();
        progresses.forEach((bookId, progress) -> {
            if (progress.createdAt < orphanBefore) {
                log.warn("오래된 생성 진행 정보 정리 - bookId: {}", bookId);
                complete(bookId, EVENT_FAILED);
                return;
            }
            synchronized (progress) {
                for (SseEmitter emitter : List.copyOf(progress.emitters)) {
                    try {
                        emitter.send(SseEmitter.event().comment("keep-alive"));
                    } catch (Exception e) {
                        progress.emitters.remove(emitter);
                    }
                }
            }
        });
    }

    int activeCount() {
        return progresses.size();
    }

    private Progress progressOf(Long bookId) {
        return progresses.computeIfAbsent(bookId, id -> new Progress());
    }

    private void broadcast(Progress progress, String event, Map<String, ?> data) {
        for (SseEmitter emitter : List.copyOf(progress.emitters)) {
            sendTo(progress, emitter, event, data);
        }
    }

    /** 전송에 실패한 구독자(연결이 끊긴 클라이언트)는 조용히 제외한다 — 생성 작업에는 영향을 주지 않는다 */
    private void sendTo(Progress progress, SseEmitter emitter, String event, Map<String, ?> data) {
        try {
            emitter.send(SseEmitter.event().name(event).data(data));
        } catch (Exception e) {
            progress.emitters.remove(emitter);
        }
    }
}
