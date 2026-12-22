import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, shadow } from '../../theme';

/** 로그인/회원가입 공통 레이아웃: 키보드 회피 + 브랜드 영역 + 폼 카드 */
export default function AuthLayout({ eyebrow, title, subtitle, children }) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.container, { paddingTop: insets.top + 32, paddingBottom: insets.bottom + 32 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.hero}>
          <Text style={styles.logo}>🍋 Remon</Text>
          {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
          <Text style={styles.title}>{title}</Text>
          {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
        </View>
        <View style={styles.form}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { flexGrow: 1, paddingHorizontal: 20, justifyContent: 'center' },
  hero: { marginBottom: 28, gap: 6 },
  logo: { fontSize: 20, fontFamily: fonts.serif, fontWeight: '700', color: colors.text, marginBottom: 28 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.6, color: colors.primary },
  title: { fontSize: 30, lineHeight: 42, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  subtitle: { fontSize: 14, lineHeight: 22, color: colors.textMuted },
  form: {
    gap: 16,
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    ...shadow(1),
  },
});
