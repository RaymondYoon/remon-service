import React, { useEffect, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getEmailVerificationRequired, register, requestEmailCode } from '../api/authApi';
import { getErrorMessage } from '../api/errors';
import AuthLayout from '../components/common/AuthLayout';
import Button from '../components/common/Button';
import FormField from '../components/common/FormField';
import { colors } from '../theme';

const MIN_PASSWORD_LENGTH = 8;
const MAX_NICKNAME_LENGTH = 20;
const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

function passwordHint(password) {
  if (password.length >= MIN_PASSWORD_LENGTH) return { text: '사용 가능한 비밀번호입니다', tone: 'ok' };
  return {
    text: `비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다`,
    tone: password.length > 0 ? 'warn' : 'muted',
  };
}

export default function SignupScreen({ navigation }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [loading, setLoading] = useState(false);
  // 서버에 메일 설정이 있을 때만 인증번호 단계를 보여 준다
  const [needsCode, setNeedsCode] = useState(false);
  const [emailCode, setEmailCode] = useState('');
  const [codeSentTo, setCodeSentTo] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const [sending, setSending] = useState(false);

  useEffect(() => {
    getEmailVerificationRequired()
      .then(({ data }) => setNeedsCode(!!data?.required))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSendCode = async () => {
    const target = email.trim();
    if (!target) {
      Alert.alert('알림', '이메일을 먼저 입력해주세요.');
      return;
    }
    setSending(true);
    try {
      await requestEmailCode(target);
      setCodeSentTo(target);
      setCooldown(RESEND_SECONDS);
    } catch (e) {
      Alert.alert('오류', getErrorMessage(e, '인증번호를 보내지 못했습니다.'));
    } finally {
      setSending(false);
    }
  };

  const handleSignup = async () => {
    if (!email.trim() || !password.trim() || !nickname.trim()) {
      Alert.alert('알림', '모든 항목을 입력해주세요.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      Alert.alert('알림', `비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`);
      return;
    }
    if (needsCode && emailCode.trim().length !== CODE_LENGTH) {
      Alert.alert('알림', '메일로 받은 인증번호 6자리를 입력해주세요.');
      return;
    }
    setLoading(true);
    try {
      await register(email.trim(), password, nickname.trim(), needsCode ? emailCode.trim() : undefined);
      Alert.alert('가입 완료', '회원가입이 완료되었습니다. 로그인해주세요.', [
        { text: '확인', onPress: () => navigation.goBack() },
      ]);
    } catch (e) {
      Alert.alert('오류', getErrorMessage(e, '회원가입에 실패했습니다.'));
    } finally {
      setLoading(false);
    }
  };

  const hint = passwordHint(password);
  const emailChanged = !!codeSentTo && codeSentTo !== email.trim();
  const codeHint = emailChanged
    ? '이메일을 바꿨어요. 인증번호를 다시 받아 주세요.'
    : codeSentTo
      ? '메일이 안 보이면 스팸함도 확인해 주세요. 10분 동안 쓸 수 있어요.'
      : '이메일로 인증번호를 보내 드려요.';
  const sendLabel = cooldown > 0 ? `다시 받기 ${cooldown}초` : codeSentTo ? '다시 받기' : '인증번호 받기';

  return (
    <AuthLayout
      eyebrow="JOIN REMON"
      title={'첫 번째 이야기를\n시작해 볼까요'}
      subtitle="가입하면 매일 레몬 2개로 소설을 만들 수 있어요."
    >
      <FormField
        label="이메일"
        value={email}
        onChangeText={setEmail}
        placeholder="example@email.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      {needsCode && (
        <View>
          <View style={styles.codeRow}>
            <FormField
              style={styles.codeField}
              label="인증번호"
              value={emailCode}
              onChangeText={setEmailCode}
              placeholder="6자리 숫자"
              keyboardType="number-pad"
              maxLength={CODE_LENGTH}
            />
            <Button
              title={sendLabel}
              variant="soft"
              onPress={handleSendCode}
              loading={sending}
              disabled={cooldown > 0}
              style={styles.codeButton}
            />
          </View>
          <Text style={[styles.codeHint, emailChanged && styles.codeHintWarn]}>{codeHint}</Text>
        </View>
      )}
      <FormField
        label="비밀번호"
        value={password}
        onChangeText={setPassword}
        placeholder={`${MIN_PASSWORD_LENGTH}자 이상 입력`}
        secureTextEntry
        hint={hint.text}
        hintTone={hint.tone}
      />
      <FormField
        label="닉네임"
        value={nickname}
        onChangeText={setNickname}
        placeholder={`닉네임 입력 (최대 ${MAX_NICKNAME_LENGTH}자)`}
        maxLength={MAX_NICKNAME_LENGTH}
      />
      <Button title="가입하기" onPress={handleSignup} loading={loading} size="lg" style={styles.submit} />
      <TouchableOpacity style={styles.link} onPress={() => navigation.goBack()}>
        <Text style={styles.linkText}>
          이미 계정이 있으신가요? <Text style={styles.linkBold}>로그인</Text>
        </Text>
      </TouchableOpacity>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  submit: { marginTop: 4 },
  codeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  codeField: { flex: 1 },
  // 라벨 높이만큼 내려 입력창과 줄을 맞춘다
  codeButton: { marginTop: 25, minWidth: 128, paddingHorizontal: 12 },
  codeHint: { fontSize: 12, marginTop: 6, color: colors.textMuted },
  codeHintWarn: { color: colors.danger },
  link: { alignItems: 'center' },
  linkText: { fontSize: 14, color: colors.textMuted },
  linkBold: { color: colors.primary, fontWeight: '700' },
});
