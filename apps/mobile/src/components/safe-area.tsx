import { useSafeAreaInsets } from 'react-native-safe-area-context';

export { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

export function useBottomBarSafeAreaStyle() {
  return { paddingBottom: Math.max(useSafeAreaInsets().bottom, 10) };
}
