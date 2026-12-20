import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from '../../theme';

/** 로그인/회원가입 공통 레이아웃: 키보드 회피 + 로고 영역 + 폼 */
export default function AuthLayout({ title, subtitle, compact = false, children }) {
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={compact ? styles.logoCompact : styles.logo}>🍋</Text>
          <Text style={compact ? styles.titleCompact : styles.title}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        <View style={styles.form}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, padding: 24, justifyContent: 'center' },
  hero: { alignItems: 'center', marginBottom: 44 },
  logo: { fontSize: 72, marginBottom: 8 },
  logoCompact: { fontSize: 56, marginBottom: 8 },
  title: { fontSize: 36, fontWeight: '800', color: colors.primary, letterSpacing: 1 },
  titleCompact: { fontSize: 28, fontWeight: '800', color: colors.primary },
  subtitle: { fontSize: 14, color: colors.textMuted, marginTop: 6, textAlign: 'center' },
  form: { gap: 16 },
});
