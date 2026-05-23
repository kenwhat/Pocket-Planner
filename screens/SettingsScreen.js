import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, Switch, Share, Image, Platform
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme, useColors } from './ThemeContext';
import * as Notifications from 'expo-notifications';

// Notification handler will be set inside the SettingsScreen component
// to ensure native modules are initialized before calling into them.

// ─── Helper: request permission ───────────────────────────────────────────────
async function requestNotificationPermission() {
  const { status: existing } = await Notifications.getPermissionsAsync();
  if (existing === 'granted') return true;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

// ─── Helper: cancel all scheduled notifications ───────────────────────────────
async function cancelAllTaskNotifications() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// ─── Helper: schedule notifications for a single task ─────────────────────────
async function scheduleNotificationsForTask(task) {
  if (task.status === 'completed') return;

  // Prefer combined datetime (date + time), fall back to date-only
  const rawDate = task.datetime || task.date;
  if (!rawDate) return;

  const dueDate = new Date(rawDate);
  if (isNaN(dueDate.getTime())) return;

  const now = new Date();
  const taskLabel = task.title || 'A task';

  // Define reminder offsets: 1 day before, 3 hours before, 1 hour before
  const reminders = [
    { offsetMs: 24 * 60 * 60 * 1000, label: 'due tomorrow' },
    { offsetMs: 3  * 60 * 60 * 1000, label: 'due in 3 hours' },
    { offsetMs: 1  * 60 * 60 * 1000, label: 'due in 1 hour' },
    { offsetMs: 30 * 60 * 1000,      label: 'due in 30 minutes' },
  ];

  for (const reminder of reminders) {
    const triggerTime = new Date(dueDate.getTime() - reminder.offsetMs);
    if (triggerTime > now) {
      await Notifications.scheduleNotificationAsync({
        content: {
          title: `⏰ Task Reminder`,
          body: `"${taskLabel}" is ${reminder.label}!`,
          sound: true,
          data: { taskId: task.id },
        },
        trigger: { date: triggerTime },
      });
    }
  }

  // Also notify at the exact due time if it's in the future
  if (dueDate > now) {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `🔔 Task Due Now`,
        body: `"${taskLabel}" is due right now!`,
        sound: true,
        data: { taskId: task.id },
      },
      trigger: { date: dueDate },
    });
  }
}

// ─── Main: reschedule all notifications from stored tasks ─────────────────────
export async function rescheduleAllNotifications() {
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return;

    await cancelAllTaskNotifications();

    const stored = await AsyncStorage.getItem('pp_tasks');
    const tasks  = stored ? JSON.parse(stored) : [];

    for (const task of tasks) {
      await scheduleNotificationsForTask(task);
    }
  } catch (e) {
    console.warn('Notification scheduling error:', e);
  }
}

// ─── SettingsScreen ────────────────────────────────────────────────────────────
export default function SettingsScreen() {
  const { darkMode, toggleDarkMode } = useTheme();
  const c = useColors();

  useEffect(() => {
    try {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
    } catch (e) {
      console.warn('Could not set notification handler:', e);
    }
  }, []);

  const [taskCount, setTaskCount] = useState(0);
  const [doneCount, setDoneCount] = useState(0);
  const [streak,    setStreak]    = useState(0);
  const [notif,     setNotif]     = useState(false);
  const [insights,  setInsights]  = useState({ topCat: '', avgPerDay: 0, completionRate: 0 });

  useFocusEffect(useCallback(() => { loadAll(); }, []));

  // On mount, restore saved notification preference
  useEffect(() => {
    (async () => {
      const saved = await AsyncStorage.getItem('pp_notif_enabled');
      if (saved === 'true') {
        const granted = await requestNotificationPermission();
        setNotif(granted);
      }
    })();
  }, []);

  const loadAll = async () => {
    try {
      const stored = await AsyncStorage.getItem('pp_tasks');
      const tasks  = stored ? JSON.parse(stored) : [];
      setTaskCount(tasks.length);
      const done = tasks.filter(t => t.status === 'completed');
      setDoneCount(done.length);
      const s = await AsyncStorage.getItem('pp_streak');
      setStreak(s ? parseInt(s) : 0);
      const catCount = tasks.reduce((acc, t) => {
        const cat = t.category || 'None'; acc[cat] = (acc[cat] || 0) + 1; return acc;
      }, {});
      const topCat = Object.entries(catCount).sort((a, b) => b[1] - a[1])[0]?.[0] || '-';
      const completionRate = tasks.length ? Math.round((done.length / tasks.length) * 100) : 0;
      const dates = [...new Set(tasks.map(t => t.date).filter(Boolean))];
      const avgPerDay = dates.length ? Math.round((tasks.length / dates.length) * 10) / 10 : 0;
      setInsights({ topCat, avgPerDay, completionRate });
    } catch (e) {}
  };

  // ── Toggle notifications on/off ──────────────────────────────────────────────
const handleNotifToggle = async (value) => {
  if (value) {
    const granted = await requestNotificationPermission();
    if (!granted) {
      Alert.alert(
        'Permission Required',
        'Please enable notifications for PocketPlanner in your device Settings.',
        [{ text: 'OK' }]
      );
      return;
    }
    setNotif(true);
    await AsyncStorage.setItem('pp_notif_enabled', 'true');
    await rescheduleAllNotifications();

    // Count how many upcoming tasks will actually get reminders
    const stored = await AsyncStorage.getItem('pp_tasks');
    const tasks = stored ? JSON.parse(stored) : [];
    const now = new Date();
    const upcoming = tasks.filter(t => {
      if (t.status === 'completed') return false;
      const due = new Date(t.datetime || t.date);
      return due > now; // only tasks still in the future
    });

    if (upcoming.length === 0) {
      Alert.alert(
        '🔔 Notifications On',
        "No upcoming tasks found. Reminders will be scheduled when you add tasks with future due dates."
      );
    } else {
      Alert.alert(
        '🔔 Notifications On',
        `Reminders set for ${upcoming.length} task${upcoming.length > 1 ? 's' : ''}! You'll be notified 1 day, 3 hours, and 1 hour before each due date.`
      );
    }
  } else {
    setNotif(false);
    await AsyncStorage.setItem('pp_notif_enabled', 'false');
    await cancelAllTaskNotifications();
    Alert.alert('🔕 Notifications Off', 'All task reminders have been cancelled.');
  }
};
  const clearAll = () => {
    Alert.alert('Clear All Tasks', 'This will delete all tasks permanently.', [
      { text: 'Cancel' },
      { text: 'Clear All', style: 'destructive', onPress: async () => {
        await cancelAllTaskNotifications();
        await AsyncStorage.multiRemove(['pp_tasks', 'pp_streak', 'pp_mood_today']);
        setTaskCount(0); setDoneCount(0); setStreak(0);
        Alert.alert('Done', 'All data cleared.');
      }}
    ]);
  };

  const exportTasks = async () => {
    try {
      const stored = await AsyncStorage.getItem('pp_tasks');
      const tasks = stored ? JSON.parse(stored) : [];
      if (tasks.length === 0) { Alert.alert('No tasks to export.'); return; }
      const lines = tasks.map(t =>
        `[${t.status?.toUpperCase()}] ${t.title} — ${t.priority} priority, ${t.date || 'no date'}${t.category ? `, ${t.category}` : ''}${t.subtasks?.length ? `\n  Subtasks: ${t.subtasks.map(s => (s.done ? '✓ ' : '○ ') + s.text).join(', ')}` : ''}`
      );
      const text = `PocketPlanner Export\n${new Date().toDateString()}\n${'─'.repeat(30)}\n${lines.join('\n')}\n${'─'.repeat(30)}\nTotal: ${tasks.length} tasks | Completed: ${tasks.filter(t => t.status === 'completed').length}`;
      await Share.share({ message: text, title: 'My PocketPlanner Tasks' });
    } catch (e) { Alert.alert('Error', 'Could not export tasks.'); }
  };

  const statItems = [
    { icon: '📋', label: 'Total Tasks',      value: taskCount },
    { icon: '✅', label: 'Completed',         value: doneCount },
    { icon: '🔥', label: 'Day Streak',        value: streak },
    { icon: '📊', label: 'Completion Rate',   value: `${insights.completionRate}%` },
    { icon: '🏷',  label: 'Top Category',     value: insights.topCat || '-' },
    { icon: '📅', label: 'Avg Tasks/Day',     value: insights.avgPerDay },
  ];

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} showsVerticalScrollIndicator={false}>

      <View style={[styles.hero, { backgroundColor: c.hero }]}>
        <View style={styles.logoCircle}>
          <Image
            source={require('../assets/pocket-planner.png')}
            style={styles.logoImage}
            resizeMode="contain"
          />
        </View>
        <Text style={[styles.appName, { color: c.textOnHero }]}>PocketPlanner</Text>
        <Text style={styles.version}>Version 2.0.0  ·  Enhanced Edition</Text>
        <View style={styles.streakHero}>
          <Text style={styles.streakHeroText}>🔥 {streak} day streak</Text>
        </View>
      </View>

      <View style={[styles.insightsCard, { backgroundColor: c.card, borderColor: c.border }]}>
        <Text style={[styles.insightsTitle, { color: c.textPrimary }]}>📈 Productivity Insights</Text>
        <View style={styles.insightsGrid}>
          {statItems.map(s => (
            <View key={s.label} style={[styles.insightItem, { borderColor: c.insightBorder }]}>
              <Text style={styles.insightIcon}>{s.icon}</Text>
              <Text style={[styles.insightValue, { color: '#1E3A5F' }]}>{s.value}</Text>
              <Text style={[styles.insightLabel, { color: c.textMuted }]}>{s.label}</Text>
            </View>
          ))}
        </View>
      </View>

      <Text style={[styles.sectionTitle, { color: c.sectionTitle }]}>Preferences</Text>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
        <View style={styles.row}>
          <View style={styles.rowLabelGroup}>
            <Text style={[styles.rowLabel, { color: c.textPrimary }]}>🔔 Notifications</Text>
            <Text style={[styles.rowSub, { color: c.textMuted }]}>
              {notif ? 'Reminders: 1 day · 3 hrs · 1 hr before due' : 'Task due date reminders are off'}
            </Text>
          </View>
          <Switch
            value={notif}
            onValueChange={handleNotifToggle}
            trackColor={{ true: '#1E3A5F', false: '#D1D5DB' }}
            thumbColor={notif ? '#fff' : '#f4f3f4'}
          />
        </View>
        <View style={[styles.divider, { backgroundColor: c.divider }]} />
        <View style={styles.row}>
          <Text style={[styles.rowLabel, { color: c.textPrimary }]}>🌙 Dark Mode</Text>
          <Switch
            value={darkMode}
            onValueChange={toggleDarkMode}
            trackColor={{ true: '#1E3A5F', false: '#D1D5DB' }}
            thumbColor={darkMode ? '#fff' : '#f4f3f4'}
          />
        </View>
      </View>

      <Text style={[styles.sectionTitle, { color: c.sectionTitle }]}>Data</Text>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
        <TouchableOpacity style={styles.actionRow} onPress={exportTasks}>
          <Text style={styles.actionIcon}>📤</Text>
          <View style={styles.actionText}>
            <Text style={[styles.actionLabel, { color: c.textPrimary }]}>Export Tasks</Text>
            <Text style={[styles.actionSub, { color: c.textMuted }]}>Share your tasks as a text summary</Text>
          </View>
          <Text style={[styles.actionArrow, { color: c.actionArrow }]}>›</Text>
        </TouchableOpacity>
        <View style={[styles.divider, { backgroundColor: c.divider }]} />
        <TouchableOpacity style={styles.actionRow} onPress={clearAll}>
          <Text style={styles.actionIcon}>🗑</Text>
          <View style={styles.actionText}>
            <Text style={[styles.actionLabel, { color: '#EF4444' }]}>Clear All Tasks</Text>
            <Text style={[styles.actionSub, { color: c.textMuted }]}>Permanently delete all data</Text>
          </View>
          <Text style={[styles.actionArrow, { color: c.actionArrow }]}>›</Text>
        </TouchableOpacity>
      </View>

      <Text style={[styles.sectionTitle, { color: c.sectionTitle }]}>About</Text>
      <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
        <View style={styles.aboutHeader}>
          <Text style={styles.aboutEmoji}>✨</Text>
          <Text style={[styles.aboutTitle, { color: c.textPrimary }]}>What's new in v2.0</Text>
        </View>
        {[
          '🎯 Mood-based task suggestions',
          '⏱ Focus Mode timer per task',
          '🧩 AI-powered task breakdown',
          '📅 Calendar heatmap view',
          '📈 Progress rings by category',
          '📤 Task export & sharing',
          '🔥 Productivity streak tracking',
          '🔔 Smart due date reminders',
        ].map(f => (
          <Text key={f} style={[styles.feature, { color: c.textSecondary, borderColor: c.featureBorder }]}>{f}</Text>
        ))}
      </View>

      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: { alignItems: 'center', paddingTop: 36, paddingBottom: 28 },
  logoCircle: {
    width: 100, height: 100, borderRadius: 50,
    backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center',
    marginBottom: 14, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2, shadowRadius: 6, elevation: 8,
  },
  logoImage: { width: 185, height: 150 },
  appName: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  version: { fontSize: 12, color: '#93C5FD', marginTop: 4 },
  streakHero: { marginTop: 12, backgroundColor: 'rgba(255,107,53,0.2)', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 6, borderWidth: 1, borderColor: 'rgba(255,107,53,0.4)' },
  streakHeroText: { fontSize: 13, color: '#FED7AA', fontWeight: '700' },
  insightsCard: { margin: 16, borderRadius: 20, padding: 16, borderWidth: 0.5 },
  insightsTitle: { fontSize: 14, fontWeight: '800', marginBottom: 16 },
  insightsGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  insightItem: { width: '33.33%', alignItems: 'center', paddingVertical: 12, borderRightWidth: 1, borderBottomWidth: 1 },
  insightIcon: { fontSize: 20, marginBottom: 4 },
  insightValue: { fontSize: 18, fontWeight: '900' },
  insightLabel: { fontSize: 10, textAlign: 'center', marginTop: 2, fontWeight: '600' },
  sectionTitle: { fontSize: 12, fontWeight: '700', paddingHorizontal: 16, paddingVertical: 8, textTransform: 'uppercase', letterSpacing: 0.8 },
  card: { borderRadius: 16, marginHorizontal: 16, marginBottom: 12, overflow: 'hidden', borderWidth: 0.5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  rowLabelGroup: { flex: 1, marginRight: 12 },
  rowLabel: { fontSize: 14, fontWeight: '500' },
  rowSub: { fontSize: 11, marginTop: 2 },
  divider: { height: 1, marginHorizontal: 16 },
  actionRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14, gap: 12 },
  actionIcon: { fontSize: 20 },
  actionText: { flex: 1 },
  actionLabel: { fontSize: 14, fontWeight: '600' },
  actionSub: { fontSize: 12, marginTop: 2 },
  actionArrow: { fontSize: 20 },
  aboutHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 16, paddingBottom: 8 },
  aboutEmoji: { fontSize: 20 },
  aboutTitle: { fontSize: 15, fontWeight: '800' },
  feature: { fontSize: 13, paddingHorizontal: 16, paddingVertical: 6, borderTopWidth: 1 },
});