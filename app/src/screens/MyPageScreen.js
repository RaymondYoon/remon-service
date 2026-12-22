import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getErrorMessage } from '../api/errors';
import { updateAvatar, updateNickname } from '../api/userApi';
import Avatar, { DEFAULT_AVATAR } from '../components/common/Avatar';
import AvatarPicker from '../components/common/AvatarPicker';
import Button from '../components/common/Button';
import { inputStyle } from '../components/common/FormField';
import TabHeader from '../components/common/TabHeader';
import { useAuth } from '../context/AuthContext';
import useLemon from '../hooks/useLemon';
import { colors, fonts, radius, TAB_BAR_SPACE } from '../theme';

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

  if (!editing) {
    return <Button title="닉네임 변경" icon="edit-2" variant="soft" onPress={startEditing} />;
  }
  return (
    <View style={styles.editBox}>
      <TextInput
        style={styles.input}
        value={input}
        onChangeText={setInput}
        placeholder="새 닉네임 입력"
        placeholderTextColor={colors.tabInactive}
        maxLength={MAX_NICKNAME_LENGTH}
        autoFocus
      />
      <View style={styles.editRow}>
        <Button title="취소" size="sm" variant="outline" onPress={() => setEditing(false)} disabled={saving} style={styles.flex} />
        <Button title="저장" size="sm" variant="dark" onPress={save} loading={saving} style={styles.flex} />
      </View>
    </View>
  );
}

function LemonStat({ label, value }) {
  return (
    <View style={styles.lemonStat}>
      <Text style={styles.lemonStatValue}>{value}</Text>
      <Text style={styles.lemonStatLabel}>{label}</Text>
    </View>
  );
}

export default function MyPageScreen() {
  const insets = useSafeAreaInsets();
  const { user, updateUser, signOut } = useAuth();
  const { lemon } = useLemon();
  const nickname = user?.nickname || '닉네임 없음';
  const avatar = user?.avatar || DEFAULT_AVATAR;
  const [savingAvatar, setSavingAvatar] = useState(false);

  const selectAvatar = async (next) => {
    if (next === avatar || savingAvatar) return;
    setSavingAvatar(true);
    try {
      await updateAvatar(next);
      await updateUser({ avatar: next });
    } catch (e) {
      Alert.alert('오류', getErrorMessage(e, '프로필 캐릭터를 바꾸지 못했습니다.'));
    } finally {
      setSavingAvatar(false);
    }
  };

  const confirmLogout = () => {
    Alert.alert('로그아웃', '로그아웃 하시겠습니까?', [
      { text: '취소', style: 'cancel' },
      { text: '로그아웃', style: 'destructive', onPress: signOut },
    ]);
  };

  return (
    <View style={styles.container}>
      <TabHeader eyebrow="MY PAGE" title="마이페이지" />

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + TAB_BAR_SPACE }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, styles.profileCard]}>
          <Avatar name={avatar} size={60} />
          <View style={styles.profileText}>
            <Text style={styles.nickname} numberOfLines={1}>{nickname}</Text>
            <Text style={styles.email} numberOfLines={1}>{user?.email ?? ''}</Text>
          </View>
        </View>

        {lemon && (
          <View style={styles.lemonCard}>
            <Text style={styles.lemonLabel}>🍋 오늘의 레몬</Text>
            <View style={styles.lemonStats}>
              <LemonStat label="남은 레몬" value={lemon.unlimited ? '∞' : lemon.lemonCount} />
              <LemonStat label="오늘 사용" value={lemon.usedToday} />
              <LemonStat label="하루 한도" value={lemon.unlimited ? '∞' : lemon.maxDaily} />
            </View>
            <Text style={styles.lemonSub}>레몬은 매일 자정에 다시 채워져요.</Text>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>프로필 캐릭터</Text>
          <AvatarPicker selected={avatar} onSelect={selectAvatar} disabled={savingAvatar} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>계정</Text>
          <NicknameEditor
            nickname={user?.nickname}
            onSaved={(next) => updateUser({ nickname: next })}
          />
          <Button title="로그아웃" icon="log-out" variant="danger" onPress={confirmLogout} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  scroll: { paddingHorizontal: 20, paddingTop: 8, gap: 14 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 18,
    gap: 12,
  },
  cardTitle: { fontSize: 18, lineHeight: 26, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  profileText: { flex: 1, gap: 2 },
  nickname: { fontSize: 22, lineHeight: 30, fontFamily: fonts.serif, fontWeight: '700', color: colors.text },
  email: { fontSize: 13, color: colors.textMuted },
  lemonCard: {
    backgroundColor: colors.lemonSoft,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.lemonBorder,
    padding: 18,
    gap: 14,
  },
  lemonLabel: { fontSize: 13, fontWeight: '700', color: colors.lemonText },
  lemonStats: { flexDirection: 'row' },
  lemonStat: { flex: 1, gap: 2 },
  lemonStatValue: { fontSize: 28, lineHeight: 36, fontFamily: fonts.serif, fontWeight: '700', color: colors.lemonText },
  lemonStatLabel: { fontSize: 12, color: colors.lemonTextSub, fontWeight: '500' },
  lemonSub: { fontSize: 12, color: colors.lemonTextSub },
  editBox: { gap: 10 },
  editRow: { flexDirection: 'row', gap: 8 },
  input: { ...inputStyle, backgroundColor: colors.background },
});
