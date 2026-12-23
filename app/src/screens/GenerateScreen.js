import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import { getBookById } from '../api/bookApi';
import Button from '../components/common/Button';
import IconButton from '../components/common/IconButton';
import { inputStyle } from '../components/common/FormField';
import LemonBadge from '../components/common/LemonBadge';
import TabHeader from '../components/common/TabHeader';
import GeneratingPanel from '../components/generate/GeneratingPanel';
import KeywordInput from '../components/generate/KeywordInput';
import OptionGroup from '../components/generate/OptionGroup';
import Section from '../components/generate/Section';
import StepCard from '../components/generate/StepCard';
import {
  DEFAULT_ENDING, DEFAULT_GENRE, DEFAULT_TONE, DEFAULT_VIEWPOINT,
  ENDINGS, GENRES, MAX_CHARACTERS, MAX_KEYWORDS, MAX_NAME_LENGTH, MAX_PROTAGONISTS, MAX_SYNOPSIS_LENGTH,
  MAX_TONES, MAX_TRAITS, PROTAGONIST_TRAITS, TONES, VIEWPOINTS, toOptions,
} from '../constants/generateOptions';
import { ROUTES } from '../constants/routes';
import useBookGeneration from '../hooks/useBookGeneration';
import useLemon from '../hooks/useLemon';
import { colors, radius, TAB_BAR_SPACE } from '../theme';

const GENRE_OPTIONS = toOptions(GENRES);
const TRAIT_OPTIONS = toOptions(PROTAGONIST_TRAITS);

/** 폼 상태 → POST /api/books/generate 요청 본문 (웹 GeneratePage 와 같은 형식 — 비어 있는 선택 항목은 null) */
function buildPayload({
  keywords, genre, tones, ending, viewpoint, traits, protagonistNames, synopsis, characters, parentBookId,
}) {
  const orNull = (list) => (list.length > 0 ? list : null);
  return {
    keywords,
    genre,
    tone: tones,
    ending,
    viewpoint,
    protagonistNames: orNull(protagonistNames),
    protagonistTrait: orNull(traits),
    synopsis: synopsis.trim() || null,
    characters: orNull(characters),
    parentBookId: parentBookId ?? null,
  };
}

export default function GenerateScreen({ navigation, route }) {
  const sequelOf = route?.params?.sequelOf ?? null;
  const [parentBook, setParentBook] = useState(null);
  const insets = useSafeAreaInsets();
  const [keywords, setKeywords] = useState([]);
  const [genre, setGenre] = useState(DEFAULT_GENRE);
  const [tones, setTones] = useState([DEFAULT_TONE]);
  const [ending, setEnding] = useState(DEFAULT_ENDING);
  const [viewpoint, setViewpoint] = useState(DEFAULT_VIEWPOINT);
  const [traits, setTraits] = useState([]);
  const [protagonistNames, setProtagonistNames] = useState([]);
  const [synopsis, setSynopsis] = useState('');
  const [characters, setCharacters] = useState([]);

  // 이어 쓰기: 앞 편의 장르·분위기·키워드를 그대로 채워 둔다 (바꿔도 된다)
  useEffect(() => {
    if (!sequelOf) {
      setParentBook(null);
      return undefined;
    }
    let active = true;
    getBookById(sequelOf)
      .then(({ data }) => {
        if (!active) return;
        setParentBook(data);
        if (GENRES.includes(data.genre)) setGenre(data.genre);
        const parentTones = (data.tone ?? '').split(',').map((t) => t.trim())
          .filter((t) => TONES.some((o) => o.value === t)).slice(0, MAX_TONES);
        if (parentTones.length > 0) setTones(parentTones);
        const parentKeywords = (data.description ?? '').replace(/^키워드:\s*/, '').split(',')
          .map((k) => k.trim()).filter(Boolean).slice(0, MAX_KEYWORDS);
        if (parentKeywords.length > 0) setKeywords(parentKeywords);
      })
      .catch(() => {
        if (active) Alert.alert('알림', '이어 쓸 책을 불러오지 못했어요.');
      });
    return () => {
      active = false;
    };
  }, [sequelOf]);

  const cancelSequel = () => navigation.setParams({ sequelOf: undefined });

  const { lemon, reloadLemon } = useLemon();

  const handleDone = useCallback((bookId) => {
    reloadLemon();
    navigation.navigate(ROUTES.READ, { bookId });
  }, [navigation, reloadLemon]);

  const handleFailed = useCallback((message) => {
    reloadLemon(); // 실패 시 서버가 레몬을 환불한다
    Alert.alert('생성 실패', message);
  }, [reloadLemon]);

  const { generating, step, live, start } = useBookGeneration({ onDone: handleDone, onFailed: handleFailed });

  const noLemon = !!lemon && lemon.lemonCount <= 0;

  const handleGenerate = () => {
    if (keywords.length === 0) {
      Alert.alert('알림', '키워드를 1개 이상 입력해주세요.');
      return;
    }
    if (noLemon) {
      Alert.alert('레몬 부족', '레몬이 없습니다. 내일 다시 시도해주세요.');
      return;
    }
    start(buildPayload({
      keywords, genre, tones, ending, viewpoint, traits, protagonistNames, synopsis, characters,
      parentBookId: parentBook?.id,
    }));
  };

  return (
    <View style={styles.container}>
      <TabHeader
        eyebrow="CREATE"
        title="책 만들기"
        sub="레몬 1개로 단편 소설 한 편"
        right={<LemonBadge lemon={lemon} detail />}
      />

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + TAB_BAR_SPACE }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!!parentBook && (
          <View style={styles.sequel}>
            <Feather name="corner-down-right" size={16} color={colors.primary} />
            <View style={styles.sequelText}>
              <Text style={styles.sequelTitle} numberOfLines={2}>「{parentBook.title}」의 다음 이야기를 써요</Text>
              <Text style={styles.sequelSub}>
                인물과 세계는 그대로 이어받아요. 다음 편에서 벌어졌으면 하는 일을 시놉시스에 적어 보세요.
              </Text>
            </View>
            <IconButton icon="x" label="이어 쓰기 취소" size={32} onPress={cancelSequel} />
          </View>
        )}

        <StepCard step="01" title="이야기의 씨앗">
          <KeywordInput keywords={keywords} onChange={setKeywords} max={MAX_KEYWORDS} maxLength={MAX_NAME_LENGTH} />
          <OptionGroup label="장르" options={GENRE_OPTIONS} selected={genre} onSelect={setGenre} />
          <Section label="한 줄 시놉시스" hint={`선택 · ${synopsis.length}/${MAX_SYNOPSIS_LENGTH}`}>
            <TextInput
              style={[styles.input, styles.textarea]}
              value={synopsis}
              onChangeText={setSynopsis}
              placeholder="예: 기억을 잃은 형사가 자신이 범인임을 깨닫는 이야기"
              placeholderTextColor={colors.tabInactive}
              maxLength={MAX_SYNOPSIS_LENGTH}
              multiline
              textAlignVertical="top"
            />
          </Section>
        </StepCard>

        <StepCard step="02" title="분위기와 결말">
          <OptionGroup
            label="분위기"
            hint={`최대 ${MAX_TONES}개`}
            options={TONES}
            selected={tones}
            onSelect={setTones}
            multiple
            max={MAX_TONES}
            min={1}
          />
          <OptionGroup label="결말" options={ENDINGS} selected={ending} onSelect={setEnding} />
        </StepCard>

        <StepCard step="03" title="등장인물">
          <OptionGroup label="서술 시점" options={VIEWPOINTS} selected={viewpoint} onSelect={setViewpoint} />
          <KeywordInput
            label="주인공 이름"
            keywords={protagonistNames}
            onChange={setProtagonistNames}
            max={MAX_PROTAGONISTS}
            maxLength={MAX_NAME_LENGTH}
            placeholder="비워두면 AI가 정해요"
            fullPlaceholder="주인공을 모두 채웠어요"
          />
          <OptionGroup
            label="주인공 성격"
            hint={`선택 · 최대 ${MAX_TRAITS}개`}
            options={TRAIT_OPTIONS}
            selected={traits}
            onSelect={setTraits}
            multiple
            max={MAX_TRAITS}
          />
          <KeywordInput
            label="조연"
            keywords={characters}
            onChange={setCharacters}
            max={MAX_CHARACTERS}
            maxLength={MAX_NAME_LENGTH}
            placeholder="예: 박사 김현우"
            fullPlaceholder="조연을 모두 채웠어요"
          />
        </StepCard>

        {generating ? (
          <GeneratingPanel step={step} live={live} />
        ) : (
          <View style={styles.submit}>
            <Button
              title="소설 만들기"
              icon="edit-3"
              size="lg"
              onPress={handleGenerate}
              disabled={keywords.length === 0 || noLemon}
            />
            <Text style={styles.submitHint}>
              {noLemon
                ? '오늘 레몬을 다 썼어요. 내일 다시 충전돼요.'
                : keywords.length === 0
                  ? '키워드를 1개 이상 넣어 주세요.'
                  : '만드는 데 1~3분 정도 걸려요.'}
            </Text>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 14 },
  input: { ...inputStyle, backgroundColor: colors.background },
  textarea: { height: 84, paddingTop: 12, paddingBottom: 12 },
  sequel: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.primarySoftBorder,
  },
  sequelText: { flex: 1, gap: 4 },
  sequelTitle: { fontSize: 14, lineHeight: 20, fontWeight: '700', color: colors.text },
  sequelSub: { fontSize: 12, lineHeight: 18, color: colors.textSecondary },
  submit: { gap: 10, marginTop: 4 },
  submitHint: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
});
