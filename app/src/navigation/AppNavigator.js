import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { LoadingView } from '../components/common/StateViews';
import { ROUTES } from '../constants/routes';
import { AUTH_STATUS, useAuth } from '../context/AuthContext';
import BookDetailScreen from '../screens/BookDetailScreen';
import LoginScreen from '../screens/LoginScreen';
import ReadScreen from '../screens/ReadScreen';
import SignupScreen from '../screens/SignupScreen';
import UserProfileScreen from '../screens/UserProfileScreen';
import MainTabs from './MainTabs';

const Stack = createStackNavigator();

const stackOptions = { headerShown: false, presentation: 'card', gestureEnabled: true };

/** 인증 상태에 따라 로그인 스택 / 메인 스택을 전환한다. */
export default function AppNavigator() {
  const { status } = useAuth();

  if (status === AUTH_STATUS.CHECKING) return <LoadingView />;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={stackOptions}>
        {status === AUTH_STATUS.SIGNED_IN ? (
          <>
            <Stack.Screen name={ROUTES.MAIN} component={MainTabs} />
            <Stack.Screen name={ROUTES.READ} component={ReadScreen} />
            <Stack.Screen name={ROUTES.BOOK_DETAIL} component={BookDetailScreen} />
            <Stack.Screen name={ROUTES.USER_PROFILE} component={UserProfileScreen} />
          </>
        ) : (
          <>
            <Stack.Screen name={ROUTES.LOGIN} component={LoginScreen} />
            <Stack.Screen name={ROUTES.SIGNUP} component={SignupScreen} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
