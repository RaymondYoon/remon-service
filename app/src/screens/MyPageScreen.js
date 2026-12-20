import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getErrorMessage } from '../api/errors';
import { updateNickname } from '../api/userApi';
import Button from '../components/common/Button';
import TabHeader from '../components/common/TabHeader';
import { useAuth } from '../context/AuthContext';
import useLemon from '../hooks/useLemon';
import { colors, radius } from '../theme';

const MAX_NICKNAME_LENGTH = 20;

function NicknameEditor({ nickname, onSaved }) {
  const [editing, setEditing] = useState(false);
  const [input, setInput] = useState(nickname ?? '');
  const [saving, setSaving] = useState(false);

  const startEditing = () => {
    setInput(nickname ?? '');
    setEditing(true);
  };

  const save = async () => {
    const trimmed = input.trim();
    if (!trimmed) {
      Alert.alert('알림', '닉네임을 입력해주세요.');
      return;
    }
    setSaving(true);
    try {
      await updateNickname(trimmed);
      await onSaved(trimmed);
      setEditing(false);
      Alert.alert('완료', '닉네임이 변경되었습니다.');
    } catch (e) {
      Alert.alert('오류', getErrorMessage(e, '닉네임 변경에 실패했습니다.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>닉네임 변경</Text>
      {editing ? (
        <View style={styles.editRow}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="새 닉네임 입력"
            placeholderTextColor={colors.textMuted}
            maxLength={MAX_NICKNAME_LENGTH}
            autoFocus
          />
          <Button title="저장" size="sm" onPress={save} loading={saving} />
          <Button title="취소" size="sm" variant="outline" onPress={() => setEditing(false)} disabled={saving} />
        </View>
      ) : (
        <Button title="닉네임 변경하기" variant="soft" size="sm" onPress={startEditing} style={styles.editBtn} />
      )}
    </View>
  );
}

export default function MyPageScreen() {
  const insets = useSafeAreaInsets();
  const { user, updateUser, signOut } = useAuth();
  const { lemon } = useLemon();

  const confirmLogout = () => {
    Alert.alert('로그아웃', '로그아웃 하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <View style={styles.container}>
      <TabHeader title="마이페이지" />

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.card, styles.profileCard]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarEmoji}>👤</Text>
          </View>
          <Text style={styles.nickname}>{user?.nickname || '닉네임 없음'}</Text>
          <Text style={styles.email}>{user?.email ?? ''}</Text>
        </View>

        {lemon && (
          <View style={styles.lemonCard}>
            <Text style={styles.lemonLabel}>🍋 보유 레몬</Text>
            <Text style={styles.lemonCount}>{lemon.lemonCount}개</Text>
            <Text style={styles.lemonSub}>오늘 {lemon.usedToday}/{lemon.maxDaily}회 사용</Text>
          </View>
        )}

        <NicknameEditor
          nickname={user?.nickname}
          onSaved={(nickname) => updateUser({ nickname })}
        />

        <Button title="로그아웃" variant="danger" onPress={confirmLogout} style={styles.logout} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 20, gap: 16 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    gap: 12,
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  profileCard: { alignItems: 'center', padding: 28, gap: 8 },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  avatarEmoji: { fontSize: 36 },
  nickname: { fontSize: 20, fontWeight: '800', color: colors.text },
  email: { fontSize: 13, color: colors.textMuted },
  lemonCard: {
    backgroundColor: colors.lemonSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.lemonBorder,
    padding: 20,
    alignItems: 'center',
    gap: 4,
  },
  lemonLabel: { fontSize: 14, fontWeight: '700', color: colors.lemonText },
  lemonCount: { fontSize: 32, fontWeight: '900', color: colors.lemonText },
  lemonSub: { fontSize: 12, color: colors.lemonTextSub },
  editRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  input: {
    flex: 1,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  editBtn: { paddingVertical: 12 },
  logout: { marginTop: 8, paddingVertical: 16, borderRadius: 14 },
});
