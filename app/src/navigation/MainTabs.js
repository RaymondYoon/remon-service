import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';
import PressableScale from '../components/common/PressableScale';
import { ROUTES } from '../constants/routes';
import GenerateScreen from '../screens/GenerateScreen';
import HomeScreen from '../screens/HomeScreen';
import LibraryScreen from '../screens/LibraryScreen';
import MyPageScreen from '../screens/MyPageScreen';
import { colors, radius, shadow, TAB_BAR } from '../theme';

const Tab = createBottomTabNavigator();

const TABS = {
  [ROUTES.HOME]: { label: '홈', icon: 'home' },
  [ROUTES.GENERATE]: { label: '만들기', icon: 'edit-3', primary: true },
  [ROUTES.LIBRARY]: { label: '서재', icon: 'book-open' },
  [ROUTES.MY_PAGE]: { label: '마이', icon: 'user' },
};

/** 떠 있는 알약 모양 하단 탭바 (웹 모바일 하단 탭바와 같은 모양). 가운데 "만들기"는 강조 버튼. */
function FloatingTabBar({ state, navigation }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { bottom: insets.bottom + TAB_BAR.gap }]}>
      {state.routes.map((route, index) => {
        const tab = TABS[route.name];
        const focused = state.index === index;
        const onPress = () => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
        };
        return (
          <PressableScale
            key={route.key}
            style={styles.item}
            onPress={onPress}
            scaleTo={0.9}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={tab.label}
          >
            {tab.primary ? (
              <View style={styles.primaryIcon}>
                <Feather name={tab.icon} size={20} color={colors.onPrimary} />
              </View>
            ) : (
              <View style={[styles.iconPill, focused && styles.iconPillActive]}>
                <Feather name={tab.icon} size={20} color={focused ? colors.text : colors.tabInactive} />
              </View>
            )}
            <Text style={[styles.label, (focused || tab.primary) && styles.labelActive]}>{tab.label}</Text>
          </PressableScale>
        );
      })}
    </View>
  );
}

const renderTabBar = (props) => <FloatingTabBar {...props} />;

export default function MainTabs() {
  return (
    <Tab.Navigator tabBar={renderTabBar} screenOptions={{ headerShown: false }}>
      <Tab.Screen name={ROUTES.HOME} component={HomeScreen} />
      <Tab.Screen name={ROUTES.GENERATE} component={GenerateScreen} />
      <Tab.Screen name={ROUTES.LIBRARY} component={LibraryScreen} />
      <Tab.Screen name={ROUTES.MY_PAGE} component={MyPageScreen} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    left: TAB_BAR.margin,
    right: TAB_BAR.margin,
    height: TAB_BAR.height,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radius.xl + 2,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 6,
    ...shadow(3),
  },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, height: TAB_BAR.height },
  iconPill: { width: 46, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  iconPillActive: { backgroundColor: colors.backgroundSubtle },
  primaryIcon: {
    width: 44,
    height: 44,
    borderRadius: 15,
    marginTop: -22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadow(3),
  },
  label: { fontSize: 10, fontWeight: '600', color: colors.tabInactive },
  labelActive: { color: colors.text, fontWeight: '700' },
});
