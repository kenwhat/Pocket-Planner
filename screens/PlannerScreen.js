import React, { useState, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from '@react-navigation/native';
import { useColors } from './ThemeContext';

export default function PlannerScreen() {
  const c = useColors();
  const [tasks, setTasks]     = useState([]);
  const [view, setView]       = useState('day');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().slice(0, 10));

  useFocusEffect(useCallback(() => { loadTasks(); }, []));

  const loadTasks = async () => {
    try {
      const stored = await AsyncStorage.getItem('pp_tasks');
      if (stored) setTasks(JSON.parse(stored));
    } catch (e) {}
  };

  const today         = new Date().toISOString().slice(0, 10);
  const priorityColor = { high: '#EF4444', medium: '#F59E0B', low: '#10B981' };
  const effortLabel   = { quick: '⚡', medium: '🔧', deep: '🧠' };

  const getMonthCalendar = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const count = tasks.filter(t => t.date === dateStr).length;
      const done  = tasks.filter(t => t.date === dateStr && t.status === 'completed').length;
      days.push({ day: d, dateStr, count, done });
    }
    return { days, monthLabel: now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) };
  };

  const isDark = c.bg !== '#F8FAFC';

  const getHeatColor = (count, done) => {
    if (count === 0) return isDark ? '#1E293B' : '#F3F4F6';
    if (done === count) return isDark ? '#065F46' : '#10B981';
    if (done > 0) return isDark ? '#713F12' : '#F59E0B';
    return isDark ? '#1E3A5F' : '#3B82F6';
  };

  const getWeekDays = () => {
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(); d.setDate(d.getDate() + i);
      const ds = d.toISOString().slice(0, 10);
      const label = i === 0 ? 'Today' : i === 1 ? 'Tomorrow'
        : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
      days.push({ label, date: ds });
    }
    return days;
  };

  const renderTaskItem = (item) => {
    const subDone  = (item.subtasks || []).filter(s => s.done).length;
    const subTotal = (item.subtasks || []).length;
    return (
      <View key={item.id} style={[styles.card, { backgroundColor: c.card, borderColor: c.border }]}>
        <View style={styles.cardLeft}>
          {item.time
            ? <Text style={[styles.timeChip, { backgroundColor: c.timeChipBg, color: c.timeChipText }]}>{item.time}</Text>
            : <View style={[styles.timeDot, { backgroundColor: c.border }]} />
          }
        </View>
        <View style={styles.cardRight}>
          <View style={styles.cardHeader}>
            <Text style={[styles.taskTitle, { color: c.textPrimary }]}>{item.title}</Text>
            <View style={styles.badges}>
              {item.effort ? <Text style={styles.effortIcon}>{effortLabel[item.effort] || ''}</Text> : null}
              <View style={[styles.badge, { backgroundColor: priorityColor[item.priority] + '22' }]}>
                <Text style={[styles.badgeText, { color: priorityColor[item.priority] }]}>{item.priority}</Text>
              </View>
            </View>
          </View>
          {item.category ? <Text style={[styles.catText, { color: c.textMuted }]}>🏷 {item.category}</Text> : null}
          {subTotal > 0 && (
            <View style={styles.subProgress}>
              <View style={[styles.subBar, { backgroundColor: c.subBar }]}>
                <View style={[styles.subFill, { width: `${(subDone / subTotal) * 100}%` }]} />
              </View>
              <Text style={[styles.subLabel, { color: c.textMuted }]}>{subDone}/{subTotal}</Text>
            </View>
          )}
        </View>
      </View>
    );
  };

  const { days, monthLabel } = getMonthCalendar();
  const selectedTasks = tasks.filter(t => t.date === selectedDate && t.status !== 'completed');

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} showsVerticalScrollIndicator={false}>

      <View style={[styles.viewToggle, { backgroundColor: c.toggleBg }]}>
        {['day', 'week', 'month'].map(v => (
          <TouchableOpacity
            key={v}
            style={[styles.toggleBtn, v === view && { backgroundColor: c.pillActive }]}
            onPress={() => setView(v)}
          >
            <Text style={[styles.toggleText, { color: c.textSecondary }, v === view && { color: c.pillTextActive }]}>
              {v.charAt(0).toUpperCase() + v.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {view === 'month' && (
        <View style={[styles.calendarCard, { backgroundColor: c.card, borderColor: c.border }]}>
          <Text style={[styles.monthLabel, { color: c.textPrimary }]}>{monthLabel}</Text>
          <View style={styles.weekdayRow}>
            {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
              <Text key={d} style={[styles.weekdayLabel, { color: c.textMuted }]}>{d}</Text>
            ))}
          </View>
          <View style={styles.daysGrid}>
            {days.map((d, i) => d === null ? (
              <View key={`empty-${i}`} style={styles.dayCell} />
            ) : (
              <TouchableOpacity
                key={d.dateStr}
                style={[
                  styles.dayCell,
                  { backgroundColor: getHeatColor(d.count, d.done) },
                  d.dateStr === today && { borderWidth: 2, borderColor: '#1E3A5F' },
                  d.dateStr === selectedDate && { backgroundColor: '#1E3A5F' },
                ]}
                onPress={() => setSelectedDate(d.dateStr)}
              >
                <Text style={[
                  styles.dayNum,
                  { color: c.textPrimary },
                  d.count > 0 && { fontWeight: '800' },
                  d.dateStr === selectedDate && { color: '#fff' },
                ]}>{d.day}</Text>
                {d.count > 0 && (
                  <View style={[styles.dayDot, { backgroundColor: d.dateStr === selectedDate ? '#fff' : priorityColor['medium'] }]} />
                )}
              </TouchableOpacity>
            ))}
          </View>
          <View style={styles.heatLegend}>
            {[
              { color: isDark ? '#1E293B' : '#F3F4F6', label: 'No tasks' },
              { color: isDark ? '#1E3A5F' : '#3B82F6', label: 'Pending' },
              { color: isDark ? '#713F12' : '#F59E0B', label: 'In progress' },
              { color: isDark ? '#065F46' : '#10B981', label: 'All done' },
            ].map(l => (
              <View key={l.label} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: l.color }]} />
                <Text style={[styles.legendText, { color: c.textMuted }]}>{l.label}</Text>
              </View>
            ))}
          </View>
          {selectedTasks.length > 0 && (
            <>
              <Text style={[styles.selectedDateLabel, { color: c.textPrimary }]}>
                {selectedDate === today ? 'Today' : selectedDate}
              </Text>
              {selectedTasks.map(t => renderTaskItem(t))}
            </>
          )}
          {selectedTasks.length === 0 && (
            <Text style={[styles.noTask, { color: c.textMuted }]}>No pending tasks on this day</Text>
          )}
        </View>
      )}

      {view === 'day' && (
        <View>
          <Text style={[styles.sectionTitle, { color: c.sectionTitle }]}>Today's Schedule</Text>
          {tasks.filter(t => t.date === today && t.status !== 'completed').length === 0
            ? <Text style={[styles.emptyText, { color: c.empty }]}>🌟 No tasks for today.</Text>
            : tasks.filter(t => t.date === today && t.status !== 'completed').map(t => renderTaskItem(t))
          }
        </View>
      )}

      {view === 'week' && getWeekDays().map(day => {
        const dayTasks = tasks.filter(t => t.date === day.date && t.status !== 'completed');
        return (
          <View key={day.date} style={styles.weekBlock}>
            <View style={[styles.dayHeader, { backgroundColor: c.badge }, day.date === today && { backgroundColor: '#1E3A5F' }]}>
              <Text style={[styles.dayLabel, { color: c.textPrimary }, day.date === today && { color: '#fff' }]}>{day.label}</Text>
              <Text style={[styles.dayCount, { color: c.textMuted }, day.date === today && { color: '#93C5FD' }]}>
                {dayTasks.length} task{dayTasks.length !== 1 ? 's' : ''}
              </Text>
            </View>
            {dayTasks.length === 0
              ? <Text style={[styles.noTask, { color: c.textMuted }]}>No tasks</Text>
              : dayTasks.map(t => renderTaskItem(t))
            }
          </View>
        );
      })}

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  viewToggle: { flexDirection: 'row', margin: 16, borderRadius: 14, padding: 4 },
  toggleBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  toggleText: { fontSize: 13, fontWeight: '700' },
  calendarCard: { margin: 16, borderRadius: 20, padding: 16, borderWidth: 0.5 },
  monthLabel: { fontSize: 16, fontWeight: '800', marginBottom: 14, textAlign: 'center' },
  weekdayRow: { flexDirection: 'row', marginBottom: 8 },
  weekdayLabel: { flex: 1, textAlign: 'center', fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  daysGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dayCell: { width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 8, marginBottom: 4 },
  dayNum: { fontSize: 13, fontWeight: '600' },
  dayDot: { width: 4, height: 4, borderRadius: 2, marginTop: 1 },
  heatLegend: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12, justifyContent: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  legendDot: { width: 10, height: 10, borderRadius: 3 },
  legendText: { fontSize: 11 },
  selectedDateLabel: { fontSize: 14, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  noTask: { fontSize: 13, textAlign: 'center', padding: 12 },
  sectionTitle: { fontSize: 13, fontWeight: '700', paddingHorizontal: 16, paddingVertical: 10, textTransform: 'uppercase', letterSpacing: 0.8 },
  emptyText: { textAlign: 'center', padding: 32, fontSize: 14 },
  card: { flexDirection: 'row', gap: 12, borderRadius: 16, marginHorizontal: 16, marginBottom: 8, padding: 14, borderWidth: 0.5 },
  cardLeft: { alignItems: 'center', width: 52 },
  timeChip: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 4, fontSize: 11, fontWeight: '700', textAlign: 'center' },
  timeDot: { width: 8, height: 8, borderRadius: 4, marginTop: 4 },
  cardRight: { flex: 1 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  taskTitle: { fontSize: 14, fontWeight: '700', flex: 1, marginRight: 8 },
  badges: { flexDirection: 'row', gap: 4, alignItems: 'center' },
  effortIcon: { fontSize: 14 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20 },
  badgeText: { fontSize: 11, fontWeight: '700', textTransform: 'capitalize' },
  catText: { fontSize: 12, marginTop: 4 },
  subProgress: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 8 },
  subBar: { flex: 1, height: 4, borderRadius: 2, overflow: 'hidden' },
  subFill: { height: '100%', backgroundColor: '#4F46E5', borderRadius: 2 },
  subLabel: { fontSize: 11, width: 28, textAlign: 'right' },
  weekBlock: { marginBottom: 6 },
  dayHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10 },
  dayLabel: { fontSize: 13, fontWeight: '700' },
  dayCount: { fontSize: 12, fontWeight: '600' },
});