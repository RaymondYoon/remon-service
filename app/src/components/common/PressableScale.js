import React, { useRef } from 'react';
import { Animated, Pressable } from 'react-native';

const SPRING = { useNativeDriver: true, speed: 40, bounciness: 8 };
const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** 누르면 살짝 눌렸다 튀어 오르는 터치 영역 (웹의 버튼 눌림 효과와 같은 느낌) */
export default function PressableScale({ children, style, scaleTo = 0.96, ...props }) {
  const scale = useRef(new Animated.Value(1)).current;
  const animate = (toValue) => Animated.spring(scale, { ...SPRING, toValue }).start();
  return (
    <AnimatedPressable
      onPressIn={() => animate(scaleTo)}
      onPressOut={() => animate(1)}
      style={[style, { transform: [{ scale }] }]}
      {...props}
    >
      {children}
    </AnimatedPressable>
  );
}
