import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from './ThemeContext';

const CATEGORY_COLORS = {
  Work: '#3B82F6', Study: '#8B5CF6', Personal: '#F59E0B',
  Health: '#10B981', Shopping: '#F43F5E', '': '#6B7280',
};

function RingProgress({ pct, color, label, count }) {
  const size = 70;
  const stroke = 6;
  return (
    <View style={{ alignItems: 'center', width: 80 }}>
      <View style={{ width: size, height: size, position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: stroke, borderColor: '#F3F4F6' }} />
        <View style={{
          position: 'absolute', width: size, height: size, borderRadius: size / 2,
          borderWidth: stroke, borderColor: color,
          borderTopColor: pct > 75 ? color : 'transparent',
          borderRightColor: pct > 25 ? color : 'transparent',
          borderBottomColor: pct > 50 ? color : 'transparent',
          borderLeftColor: color,
          transform: [{ rotate: '-90deg' }], opacity: 0.85,
        }} />
        <Text style={{ fontSize: 14, fontWeight: '800', color }}>{Math.round(pct)}%</Text>
      </View>
      <Text style={{ fontSize: 11, fontWeight: '700', color: '#374151', marginTop: 6 }}>{label || 'None'}</Text>
      <Text style={{ fontSize: 10, color: '#9CA3AF' }}>{count} done</Text>
    </View>
  );
}

export default function CompletedScreen() {
  const c = useColors();
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState('all');

  useFocusEffect(useCallback(() => { loadTasks(); }, []));

  const loadTasks = async () => {
    try {
      const stored = await AsyncStorage.getItem('pp_tasks');
      if (stored) setTasks(JSON.parse(stored));
    } catch (e) {}
  };

  const restore = async (id) => {
    const updated = tasks.map(t => t.id === id ? { ...t, status: 'pending' } : t);
    setTasks(updated); await AsyncStorage.setItem('pp_tasks', JSON.stringify(updated));
  };

  const deleteTask = async (id) => {
    Alert.alert('Delete', 'Remove this task permanently?', [
      { text: 'Cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => {
        const updated = tasks.filter(t => t.id !== id);
        setTasks(updated); await AsyncStorage.setItem('pp_tasks', JSON.stringify(updated));
      }}
    ]);
  };

  const completed = tasks.filter(t => t.status === 'completed');
  const categories = ['all', ...new Set(tasks.map(t => t.category || ''))];

  const catStats = Object.entries(
    tasks.reduce((acc, t) => {
      const cat = t.category || '';
      if (!acc[cat]) acc[cat] = { total: 0, done: 0 };
      acc[cat].total++;
      if (t.status === 'completed') acc[cat].done++;
      return acc;
    }, {})
  ).filter(([, v]) => v.total > 0);

  const filtered = filter === 'all' ? completed : completed.filter(t => (t.category || '') === filter);

  const today = new Date().toISOString().slice(0, 10);
  const todayDone = completed.filter(t => t.completedAt && new Date(t.completedAt).toISOString().slice(0, 10) === today).length;
  const todayTotal = tasks.filter(t => t.date === today).length;
  const productivityScore = todayTotal > 0 ? Math.round((todayDone / todayTotal) * 100) : 0;

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} showsVerticalScrollIndicator={false}>

      {todayTotal > 0 && (
        <View style={[styles.scoreCard, { backgroundColor: c.hero }]}>
          <View>
            <Text style={[styles.scoreTitle, { color: c.textOnHero }]}>Today's Score</Text>
            <Text style={styles.scoreSub}>{todayDone} of {todayTotal} tasks done</Text>
          </View>
          <View style={[styles.scoreRing, { borderColor: c.scoreRingBorder }]}>
            <Text style={[styles.scoreNum, { color: c.scoreRingNum }]}>{productivityScore}%</Text>
          </View>
        </View>
      )}

      {catStats.length > 0 && (
        <View style={[styles.ringsCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.ringsTitle, { color: c.sectionTitle }]}>Progress by Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.ringsRow}>
            {catStats.map(([cat, { total, done }]) => (
              <RingProgress key={cat} pct={total ? (done / total) * 100 : 0} color={CATEGORY_COLORS[cat] || '#6B7280'} label={cat || 'None'} count={done} />
            ))}
          </ScrollView>
        </View>
      )}

      <Text style={[styles.sectionTitle, { color: c.sectionTitle }]}>
        {completed.length} task{completed.length !== 1 ? 's' : ''} completed
      </Text>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {categories.map(cat => (
          <TouchableOpacity
            key={cat}
            style={[styles.filterPill, { backgroundColor: c.filterPill, borderColor: c.border },
              filter === cat && { backgroundColor: c.pillActive, borderColor: c.pillActive }]}
            onPress={() => setFilter(cat)}
          >
            <Text style={[styles.filterText, { color: c.textSecondary }, filter === cat && { color: c.pillTextActive }]}>
              {cat === 'all' ? 'All' : cat || 'None'}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyEmoji}>🏆</Text>
          <Text style={[styles.emptyText, { color: c.empty }]}>No completed tasks yet.</Text>
        </View>
      ) : (
        filtered.map(item => {
          const catColor = CATEGORY_COLORS[item.category || ''] || '#6B7280';
          const subDone  = (item.subtasks || []).filter(s => s.done).length;
          const subTotal = (item.subtasks || []).length;
          return (
            <View key={item.id} style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
              <View style={[styles.catStripe, { backgroundColor: catColor }]} />
              <View style={styles.cardBody}>
                <Text style={[styles.taskTitle, { color: c.textMuted }]}>{item.title}</Text>
                {item.desc ? <Text style={[styles.taskDesc, { color: c.textMuted }]}>{item.desc}</Text> : null}
                <View style={styles.meta}>
                  {item.date ? <Text style={[styles.metaText, { color: c.textMuted }]}>📅 {item.date}</Text> : null}
                  {item.category ? <Text style={[styles.categoryTag, { color: catColor, backgroundColor: catColor + '18' }]}>{item.category}</Text> : null}
                  {item.effort ? <Text style={[styles.metaText, { color: c.textMuted }]}>{({ quick: '⚡ Quick', medium: '🔧 Medium', deep: '🧠 Deep' })[item.effort] || ''}</Text> : null}
                </View>
                {subTotal > 0 && (
                  <View style={styles.subRow}>
                    <View style={[styles.subBar, { backgroundColor: c.subBar }]}>
                      <View style={[styles.subFill, { width: `${(subDone / subTotal) * 100}%` }]} />
                    </View>
                    <Text style={[styles.subLabel, { color: c.textMuted }]}>{subDone}/{subTotal} subtasks</Text>
                  </View>
                )}
                <View style={styles.doneBadgeRow}>
                  <View style={[styles.doneBadge, { backgroundColor: c.doneBadgeBg }]}>
                    <Text style={[styles.doneBadgeText, { color: c.doneBadgeText }]}>✓ Completed</Text>
                  </View>
                </View>
                <View style={styles.actions}>
                  <TouchableOpacity style={[styles.restoreBtn, { backgroundColor: c.restoreBg }]} onPress={() => restore(item.id)}>
                    <Text style={[styles.restoreText, { color: c.restoreText }]}>↩ Restore</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[styles.deleteBtn, { backgroundColor: c.deleteBg }]} onPress={() => deleteTask(item.id)}>
                    <Text style={[styles.deleteText, { color: c.deleteText }]}>🗑 Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })
      )}
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scoreCard: { margin: 16, borderRadius: 20, padding: 20, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  scoreTitle: { fontSize: 16, fontWeight: '800' },
  scoreSub: { fontSize: 12, color: '#93C5FD', marginTop: 4 },
  scoreRing: { width: 64, height: 64, borderRadius: 32, borderWidth: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.1)' },
  scoreNum: { fontSize: 16, fontWeight: '900' },
  ringsCard: { marginHorizontal: 16, borderRadius: 20, padding: 16, marginBottom: 4, borderWidth: 0.5 },
  ringsTitle: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 12 },
  ringsRow: { gap: 16, paddingRight: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '700', paddingHorizontal: 16, paddingVertical: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  filterRow: { paddingHorizontal: 16, paddingBottom: 10, gap: 8 },
  filterPill: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5 },
  filterText: { fontSize: 13, fontWeight: '600' },
  card: { borderRadius: 16, marginHorizontal: 16, marginBottom: 10, flexDirection: 'row', overflow: 'hidden', borderWidth: 0.5 },
  catStripe: { width: 4 },
  cardBody: { flex: 1, padding: 14 },
  taskTitle: { fontSize: 15, fontWeight: '700', textDecorationLine: 'line-through' },
  taskDesc: { fontSize: 13, marginTop: 4 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, alignItems: 'center' },
  metaText: { fontSize: 12 },
  categoryTag: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
  subBar: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  subFill: { height: '100%', backgroundColor: '#10B981', borderRadius: 2 },
  subLabel: { fontSize: 11 },
  doneBadgeRow: { marginTop: 8 },
  doneBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, alignSelf: 'flex-start' },
  doneBadgeText: { fontSize: 11, fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 8, marginTop: 10 },
  restoreBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  restoreText: { fontSize: 12, fontWeight: '700' },
  deleteBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8 },
  deleteText: { fontSize: 12, fontWeight: '700' },
  empty: { alignItems: 'center', padding: 48 },
  emptyEmoji: { fontSize: 40, marginBottom: 8 },
  emptyText: { fontSize: 14 },
});