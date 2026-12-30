import type { PropsWithChildren } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import type { Edge, EdgeMode, SafeAreaViewProps } from 'react-native-safe-area-context';

// SDK 58 streams web HTML. CSS insets preserve that content without a measuring
// SafeAreaProvider updating state during hydration. Native keeps its own provider.
export function SafeAreaProvider({ children }: PropsWithChildren) {
  return children;
}

export function SafeAreaView({ edges, mode = 'padding', style, ...props }: SafeAreaViewProps) {
  const base = StyleSheet.flatten(style) ?? {};
  const insetStyle: Record<string, string> = {};
  for (const edge of ['top', 'right', 'bottom', 'left'] as Edge[]) {
    const behavior = !edges ? 'additive' : Array.isArray(edges)
      ? (edges.includes(edge) ? 'additive' : 'off')
      : (edges as Partial<Record<Edge, EdgeMode>>)[edge];
    if (!behavior || behavior === 'off') continue;
    const property = `${mode}${edge[0].toUpperCase()}${edge.slice(1)}`;
    const axis = edge === 'top' || edge === 'bottom' ? 'Vertical' : 'Horizontal';
    const value = base[property as keyof ViewStyle] ?? base[`${mode}${axis}`] ?? base[mode] ?? 0;
    const spacing = typeof value === 'number' ? `${value}px` : String(value);
    const inset = `env(safe-area-inset-${edge}, 0px)`;
    insetStyle[property] = behavior === 'maximum' ? `max(${spacing}, ${inset})` : `calc(${spacing} + ${inset})`;
  }
  // React Native Web accepts CSS lengths; native ViewStyle only models numeric
  // and percentage lengths. The platform file prevents these reaching native.
  return <View {...props} style={[style, insetStyle as ViewStyle]} />;
}

export function useBottomBarSafeAreaStyle(): ViewStyle {
  return { paddingBottom: 'max(env(safe-area-inset-bottom, 0px), 10px)' } as unknown as ViewStyle;
}
