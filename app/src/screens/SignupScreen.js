import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { register } from '../api/authApi';
import { getErrorMessage } from '../api/errors';
import AuthLayout from '../components/common/AuthLayout';
import Button from '../components/common/Button';
import FormField from '../components/common/FormField';
import { colors } from '../theme';

const MIN_PASSWORD_LENGTH = 8;
const MAX_NICKNAME_LENGTH = 20;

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

  const handleSignup = async () => {
    if (!email.trim() || !password.trim() || !nickname.trim()) {
      Alert.alert('알림', '모든 항목을 입력해주세요.');
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      Alert.alert('알림', `비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 합니다.`);
      return;
    }
    setLoading(true);
    try {
      await register(email.trim(), password, nickname.trim());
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
  link: { alignItems: 'center' },
  linkText: { fontSize: 14, color: colors.textMuted },
  linkBold: { color: colors.primary, fontWeight: '700' },
});
