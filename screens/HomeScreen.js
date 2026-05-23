import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from './ThemeContext';

const MOODS = [
  { key: 'energized', label: '⚡ Energized', color: '#F59E0B', bg: '#FEF3C7' },
  { key: 'focused',   label: '🎯 Focused',   color: '#2563EB', bg: '#DBEAFE' },
  { key: 'tired',     label: '😴 Tired',     color: '#8B5CF6', bg: '#EDE9FE' },
  { key: 'calm',      label: '🌿 Calm',      color: '#10B981', bg: '#D1FAE5' },
];

const MOOD_DARK_BG = {
  energized: '#3B2800',
  focused:   '#0C1F40',
  tired:     '#1E1040',
  calm:      '#052E16',
};

const MOOD_PRIORITY_MAP = {
  energized: 'high',
  focused:   'medium',
  tired:     'low',
  calm:      'medium',
};

function isOverdue(task) {
  if (!task.date || task.status === 'completed') return false;
  const taskDate = task.time
    ? new Date(`${task.date}T${task.time}`)
    : new Date(`${task.date}T23:59:59`);
  return taskDate < new Date();
}

export default function HomeScreen({ navigation }) {
  const c = useColors();
  const [tasks, setTasks]       = useState([]);
  const [mood, setMood]         = useState(null);
  const [streak, setStreak]     = useState(0);
  const [showMood, setShowMood] = useState(false);
  const [focusId, setFocusId]   = useState(null);
  const [focusSec, setFocusSec] = useState(0);
  const [timerRef, setTimerRef] = useState(null);

  useFocusEffect(
    useCallback(() => {
      loadAll();
      return () => { if (timerRef) clearInterval(timerRef); };
    }, [])
  );

  const loadAll = async () => {
    try {
      const stored = await AsyncStorage.getItem('pp_tasks');
      const t = stored ? JSON.parse(stored) : [];
      setTasks(t);
      const s = await AsyncStorage.getItem('pp_streak');
      setStreak(s ? parseInt(s) : 0);
      const m = await AsyncStorage.getItem('pp_mood_today');
      if (m) setMood(m);
    } catch (e) {}
  };

  const saveMood = async (m) => {
    setMood(m); setShowMood(false);
    await AsyncStorage.setItem('pp_mood_today', m);
  };

  const startFocus = (id) => {
    if (timerRef) clearInterval(timerRef);
    setFocusId(id); setFocusSec(0);
    const ref = setInterval(() => setFocusSec(s => s + 1), 1000);
    setTimerRef(ref);
  };

  const stopFocus = () => {
    if (timerRef) clearInterval(timerRef);
    setTimerRef(null); setFocusId(null); setFocusSec(0);
  };

  const formatTimer = (s) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const sec = (s % 60).toString().padStart(2, '0');
    return `${m}:${sec}`;
  };

  const markDone = async (id) => {
    const updated = tasks.map(t => t.id === id ? { ...t, status: 'completed', completedAt: Date.now() } : t);
    setTasks(updated);
    await AsyncStorage.setItem('pp_tasks', JSON.stringify(updated));
    if (focusId === id) stopFocus();
    const newStreak = streak + 1;
    setStreak(newStreak);
    await AsyncStorage.setItem('pp_streak', newStreak.toString());
  };

  const activeTasks  = tasks.filter(t => t.status !== 'completed');
  const doneTasks    = tasks.filter(t => t.status === 'completed');
  const highPriority = tasks.filter(t => t.priority === 'high' && t.status !== 'completed');
  const today        = new Date().toISOString().slice(0, 10);
  const todayTasks   = tasks.filter(t => t.date === today && t.status !== 'completed');
  const overdueTasks = activeTasks.filter(t => isOverdue(t));

  const suggestedTasks = mood
    ? activeTasks.filter(t => t.priority === MOOD_PRIORITY_MAP[mood]).slice(0, 3)
    : [];

  const getPriorityColor = (p) => ({ high: '#EF4444', medium: '#F59E0B', low: '#10B981' }[p] || '#6B7280');
  const getStatusColor   = (s) => ({ completed: '#10B981', ongoing: '#F59E0B', pending: '#3B82F6' }[s] || '#6B7280');
  const currentMood = MOODS.find(m => m.key === mood);

  const renderTask = (item, highlight = false) => {
    const isDark = c.bg !== '#F8FAFC';
    const overdue = isOverdue(item);
    return (
      <View key={item.id} style={[
        styles.card,
        { backgroundColor: c.card, borderColor: highlight ? '#818CF8' : overdue ? '#EF4444' : c.border },
        highlight && !overdue && styles.cardHighlight,
        overdue && styles.cardOverdue,
      ]}>
        {overdue && (
          <View style={styles.overdueTag}>
            <Text style={styles.overdueTagText}>🚨 Overdue</Text>
          </View>
        )}
        {highlight && !overdue && (
          <View style={styles.suggestTag}>
            <Text style={styles.suggestTagText}>✨ Suggested for you</Text>
          </View>
        )}
        <View style={styles.cardHeader}>
          <Text style={[styles.taskTitle, { color: c.textPrimary }]} numberOfLines={1}>{item.title}</Text>
          <View style={[styles.badge, { backgroundColor: getPriorityColor(item.priority) + '22' }]}>
            <Text style={[styles.badgeText, { color: getPriorityColor(item.priority) }]}>{item.priority}</Text>
          </View>
        </View>
        {item.desc ? <Text style={[styles.taskDesc, { color: c.textSecondary }]} numberOfLines={2}>{item.desc}</Text> : null}
        <View style={styles.taskMeta}>
          {item.date ? <Text style={[styles.metaText, { color: overdue ? '#EF4444' : c.textMuted }]}>📅 {item.date}</Text> : null}
          {item.time ? <Text style={[styles.metaText, { color: overdue ? '#EF4444' : c.textMuted }]}>🕐 {item.time}</Text> : null}
          {item.category ? <Text style={[styles.metaText, { color: c.textMuted }]}>🏷 {item.category}</Text> : null}
        </View>

        {focusId === item.id && (
          <View style={[styles.focusBar, { backgroundColor: c.focusBarBg }]}>
            <View style={styles.focusPulse} />
            <Text style={[styles.focusTime, { color: c.focusBarText }]}>{formatTimer(focusSec)}</Text>
            <Text style={[styles.focusLabel, { color: c.focusBarSub }]}>Focus Mode Active</Text>
          </View>
        )}

        <View style={styles.cardFooter}>
          <View style={[styles.statusBadge, { backgroundColor: getStatusColor(item.status) + '22' }]}>
            <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>{item.status}</Text>
          </View>
          <View style={styles.actions}>
            {focusId !== item.id ? (
              <TouchableOpacity style={[styles.focusBtn, { backgroundColor: c.focusBtnBg }]} onPress={() => startFocus(item.id)}>
                <Text style={[styles.focusBtnText, { color: c.focusBtnText }]}>⏱ Focus</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity style={[styles.stopBtn, { backgroundColor: c.stopBtnBg }]} onPress={stopFocus}>
                <Text style={[styles.stopBtnText, { color: c.stopBtnText }]}>⏹ Stop</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity style={[styles.doneBtn, { backgroundColor: c.doneBtnBg }]} onPress={() => markDone(item.id)}>
              <Text style={[styles.doneBtnText, { color: c.doneBtnText }]}>✓ Done</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.editBtn, { backgroundColor: c.editBtnBg }]} onPress={() => navigation.navigate('Add Task', { task: item })}>
              <Text style={[styles.editBtnText, { color: c.editBtnText }]}>Edit</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  const isDark = c.bg !== '#F8FAFC';

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} showsVerticalScrollIndicator={false}>

      <View style={[styles.heroBanner, { backgroundColor: c.hero }]}>
        <View style={styles.heroLeft}>
          <Text style={[styles.heroGreeting, { color: c.textOnHero }]}>Good {getTimeGreeting()} 👋</Text>
          <Text style={styles.heroSub}>
            {activeTasks.length === 0 ? "All clear! Add a task." : `${activeTasks.length} task${activeTasks.length !== 1 ? 's' : ''} remaining`}
          </Text>
        </View>
        <View style={styles.streakBadge}>
          <Text style={styles.streakFire}>🔥</Text>
          <Text style={styles.streakNum}>{streak}</Text>
          <Text style={styles.streakLabel}>streak</Text>
        </View>
      </View>

      <TouchableOpacity
        style={[
          styles.moodCard,
          { backgroundColor: c.moodCard, borderColor: c.border },
          currentMood && { backgroundColor: isDark ? MOOD_DARK_BG[currentMood.key] : currentMood.bg, borderColor: currentMood.color + '44' },
        ]}
        onPress={() => setShowMood(!showMood)}
      >
        <Text style={[styles.moodTitle, { color: c.textPrimary }]}>
          {currentMood ? `Feeling ${currentMood.label}` : '🌤 How are you feeling today?'}
        </Text>
        <Text style={[styles.moodArrow, { color: c.textMuted }]}>{showMood ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {showMood && (
        <View style={styles.moodPicker}>
          {MOODS.map(m => (
            <TouchableOpacity
              key={m.key}
              style={[styles.moodOption, {
                backgroundColor: isDark ? MOOD_DARK_BG[m.key] : m.bg,
                borderColor: m.color + '55',
              }]}
              onPress={() => saveMood(m.key)}
            >
              <Text style={[styles.moodOptionText, { color: m.color }]}>{m.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={styles.statsGrid}>
        {[
          { num: activeTasks.length, label: 'Active', color: c.textPrimary },
          { num: doneTasks.length, label: 'Done', color: '#10B981' },
          { num: highPriority.length, label: 'Urgent', color: '#EF4444' },
          { num: todayTasks.length, label: 'Today', color: '#2563EB' },
          { num: overdueTasks.length, label: 'Overdue', color: '#EF4444' },
        ].map(s => (
          <View key={s.label} style={[styles.statCard, { backgroundColor: c.statCard, borderColor: c.border }]}>
            <Text style={[styles.statNum, { color: s.color }]}>{s.num}</Text>
            <Text style={[styles.statLabel, { color: c.textMuted }]}>{s.label}</Text>
          </View>
        ))}
      </View>

      {overdueTasks.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { color: '#EF4444' }]}>🚨 Overdue</Text>
          {overdueTasks.map(item => renderTask(item))}
        </>
      )}

      {suggestedTasks.length > 0 && (
        <>
          <Text style={[styles.sectionTitle, { color: c.sectionTitle }]}>Based on your mood</Text>
          {suggestedTasks.map(item => renderTask(item, true))}
        </>
      )}

      <Text style={[styles.sectionTitle, { color: c.sectionTitle }]}>Active Tasks</Text>
      {activeTasks.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>🎉</Text>
          <Text style={[styles.emptyText, { color: c.empty }]}>No active tasks. Add one!</Text>
        </View>
      ) : (
        activeTasks.map(item => renderTask(item))
      )}

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

function getTimeGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Morning';
  if (h < 17) return 'Afternoon';
  return 'Evening';
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  heroBanner: { paddingHorizontal: 20, paddingTop: 24, paddingBottom: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroLeft: { flex: 1 },
  heroGreeting: { fontSize: 22, fontWeight: '800', letterSpacing: -0.5 },
  heroSub: { fontSize: 13, color: '#93C5FD', marginTop: 4 },
  streakBadge: { backgroundColor: '#FF6B35', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center' },
  streakFire: { fontSize: 20 },
  streakNum: { fontSize: 20, fontWeight: '900', color: '#fff', lineHeight: 22 },
  streakLabel: { fontSize: 10, color: '#FFD4C2', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  moodCard: { margin: 16, marginBottom: 0, borderRadius: 14, padding: 14, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1.5 },
  moodTitle: { fontSize: 14, fontWeight: '600' },
  moodArrow: { fontSize: 12 },
  moodPicker: { marginHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  moodOption: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 24, borderWidth: 1.5, flex: 1, minWidth: '45%', alignItems: 'center' },
  moodOptionText: { fontSize: 13, fontWeight: '700' },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', padding: 16, gap: 10 },
  statCard: { flex: 1, minWidth: '45%', borderRadius: 16, padding: 16, alignItems: 'center', borderWidth: 0.5 },
  statNum: { fontSize: 30, fontWeight: '900', letterSpacing: -1 },
  statLabel: { fontSize: 11, marginTop: 4, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  sectionTitle: { fontSize: 13, fontWeight: '700', paddingHorizontal: 16, paddingVertical: 8, textTransform: 'uppercase', letterSpacing: 0.8 },
  card: { borderRadius: 16, marginHorizontal: 16, marginBottom: 10, padding: 16, borderWidth: 1 },
  cardHighlight: { borderWidth: 1.5, borderColor: '#818CF8' },
  cardOverdue: { borderWidth: 1.5, borderColor: '#EF4444', backgroundColor: '#FFF5F5' },
  suggestTag: { backgroundColor: '#EEF2FF', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start', marginBottom: 8 },
  suggestTagText: { fontSize: 11, color: '#4F46E5', fontWeight: '700' },
  overdueTag: { backgroundColor: '#FEE2E2', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, alignSelf: 'flex-start', marginBottom: 8 },
  overdueTagText: { fontSize: 11, color: '#DC2626', fontWeight: '700' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  taskTitle: { fontSize: 15, fontWeight: '700', flex: 1, marginRight: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  taskDesc: { fontSize: 13, marginTop: 6, lineHeight: 18 },
  taskMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 },
  metaText: { fontSize: 12 },
  focusBar: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, padding: 10, marginTop: 10 },
  focusPulse: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#F97316' },
  focusTime: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  focusLabel: { fontSize: 12, fontWeight: '600' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  actions: { flexDirection: 'row', gap: 6 },
  focusBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  focusBtnText: { fontSize: 12, fontWeight: '700' },
  stopBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  stopBtnText: { fontSize: 12, fontWeight: '700' },
  doneBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  doneBtnText: { fontSize: 12, fontWeight: '700' },
  editBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  editBtnText: { fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', padding: 40 },
  emptyEmoji: { fontSize: 40, marginBottom: 8 },
  emptyText: { fontSize: 14 },
});