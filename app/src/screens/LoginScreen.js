import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { getErrorMessage } from '../api/errors';
import AuthLayout from '../components/common/AuthLayout';
import Button from '../components/common/Button';
import FormField from '../components/common/FormField';
import { ROUTES } from '../constants/routes';
import { useAuth } from '../context/AuthContext';
import { colors } from '../theme';

export default function LoginScreen({ navigation }) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('알림', '이메일과 비밀번호를 입력해주세요.');
      return;
    }
    setLoading(true);
    try {
      // 성공하면 인증 상태가 바뀌면서 이 화면은 언마운트된다
      await signIn(email.trim(), password);
    } catch (e) {
      setLoading(false);
      Alert.alert('로그인 실패', getErrorMessage(e, '로그인에 실패했습니다.'));
    }
  };

  return (
    <AuthLayout
      eyebrow="WELCOME BACK"
      title={'다시 만나서\n반가워요'}
      subtitle="키워드 몇 개로 나만의 단편 소설을 만들어 보세요."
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
        placeholder="비밀번호 입력"
        secureTextEntry
        onSubmitEditing={handleLogin}
        returnKeyType="done"
      />
      <Button title="로그인" onPress={handleLogin} loading={loading} size="lg" style={styles.submit} />
      <TouchableOpacity style={styles.link} onPress={() => navigation.navigate(ROUTES.SIGNUP)}>
        <Text style={styles.linkText}>
          계정이 없으신가요? <Text style={styles.linkBold}>회원가입</Text>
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
