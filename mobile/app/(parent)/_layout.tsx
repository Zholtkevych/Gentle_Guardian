import { Tabs } from 'expo-router';
import { Text, StyleSheet } from 'react-native';
import { Colors, Spacing, Typography } from '@/theme';

function TabIcon({ icon, label, focused }: { icon: string; label: string; focused: boolean }) {
  return (
    <Text style={[styles.icon, focused && styles.iconFocused]}>{icon}</Text>
  );
}

export default function ParentLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: Colors.primary[400],
        tabBarInactiveTintColor: Colors.text.tertiary,
        tabBarLabelStyle: styles.label,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ focused }) => <TabIcon icon="🏠" label="Home" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="profiles"
        options={{
          title: 'Children',
          tabBarIcon: ({ focused }) => <TabIcon icon="👶" label="Children" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="reports"
        options={{
          title: 'Reports',
          tabBarIcon: ({ focused }) => <TabIcon icon="📊" label="Reports" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ focused }) => <TabIcon icon="⚙️" label="Settings" focused={focused} />,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Colors.background.secondary,
    borderTopColor: Colors.neutral[800],
    borderTopWidth: 1,
    height: 80,
    paddingBottom: Spacing[4],
    paddingTop: Spacing[2],
  },
  label: { ...Typography.caption },
  icon: { fontSize: 24, opacity: 0.5 },
  iconFocused: { opacity: 1 },
});
