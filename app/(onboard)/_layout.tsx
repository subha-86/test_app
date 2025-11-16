import { Stack } from "expo-router";

export default function RootLayout() {
  return(
    <Stack>
      <Stack.Screen name="Onboard" options={{ headerShown: false }} />
    </Stack>
  );
}
