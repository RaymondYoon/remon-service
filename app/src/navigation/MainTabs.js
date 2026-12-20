import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ROUTES } from '../constants/routes';
import GenerateScreen from '../screens/GenerateScreen';
import HomeScreen from '../screens/HomeScreen';
import LibraryScreen from '../screens/LibraryScreen';
import MyPageScreen from '../screens/MyPageScreen';
import { colors, shadow } from '../theme';

const Tab = createBottomTabNavigator();

const tabIcon = (icon) => ({ focused }) => (
  <Text style={[styles.icon, !focused && styles.iconInactive]}>{icon}</Text>
);

/** 가운데 떠 있는 "책 만들기" 버튼 */
function GenerateTabButton({ onPress }) {
  return (
    <TouchableOpacity
      style={styles.fab}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel="책 만들기"
    >
      <Text style={styles.fabIcon}>🍋</Text>
    </TouchableOpacity>
  );
}

const screenOptions = {
  headerShown: false,
  tabBarStyle: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.borderNeutral,
    paddingBottom: Platform.OS === 'ios' ? 0 : 6,
    paddingTop: 6,
    height: Platform.OS === 'ios' ? 80 : 64,
    overflow: 'visible',
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -2 }, shadowOpacity: 0.06, shadowRadius: 8 },
      android: { elevation: 8 },
    }),
  },
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.tabInactive,
  tabBarLabelStyle: { fontSize: 11, fontWeight: '600', marginTop: 2 },
};

export default function MainTabs() {
  return (
    <Tab.Navigator screenOptions={screenOptions}>
      <Tab.Screen
        name={ROUTES.HOME}
        component={HomeScreen}
        options={{ tabBarLabel: '홈', tabBarIcon: tabIcon('🏠') }}
      />
      <Tab.Screen
        name={ROUTES.GENERATE}
        component={GenerateScreen}
        options={{
          tabBarLabel: '',
          tabBarIcon: () => null,
          tabBarButton: (props) => <GenerateTabButton onPress={props.onPress} />,
        }}
      />
      <Tab.Screen
        name={ROUTES.LIBRARY}
        component={LibraryScreen}
        options={{ tabBarLabel: '서재', tabBarIcon: tabIcon('📚') }}
      />
      <Tab.Screen
        name={ROUTES.MY_PAGE}
        component={MyPageScreen}
        options={{ tabBarLabel: '마이', tabBarIcon: tabIcon('👤') }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  icon: { fontSize: 20 },
  iconInactive: { opacity: 0.45 },
  fab: {
    top: -20,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow(4),
  },
  fabIcon: { fontSize: 28 },
});
