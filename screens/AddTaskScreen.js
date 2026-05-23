import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, Alert, Platform, ActivityIndicator
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useColors } from './ThemeContext';
import { rescheduleAllNotifications } from './SettingsScreen';

export default function AddTaskScreen({ route, navigation }) {
  const c = useColors();
  const editingTask = route.params?.task;

  const [title, setTitle]           = useState('');
  const [desc, setDesc]             = useState('');
  const [date, setDate]             = useState(new Date());
  const [time, setTime]             = useState(new Date());
  const [priority, setPriority]     = useState('medium');
  const [status, setStatus]         = useState('pending');
  const [category, setCategory]     = useState('');
  const [subtasks, setSubtasks]     = useState([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [aiLoading, setAiLoading]   = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [effort, setEffort]         = useState('medium');

  useEffect(() => {
    if (editingTask) {
      setTitle(editingTask.title || '');
      setDesc(editingTask.desc || '');
      if (editingTask.date) setDate(new Date(editingTask.date));
      if (editingTask.time) {
        const [h, m] = editingTask.time.split(':');
        const t = new Date(); t.setHours(parseInt(h), parseInt(m));
        setTime(t);
      }
      setPriority(editingTask.priority || 'medium');
      setStatus(editingTask.status || 'pending');
      setCategory(editingTask.category || '');
      setSubtasks(editingTask.subtasks || []);
      setEffort(editingTask.effort || 'medium');
    }
  }, [editingTask]);

  const formatDate        = (d) => d.toISOString().slice(0, 10);
  const formatTime        = (t) => `${t.getHours().toString().padStart(2,'0')}:${t.getMinutes().toString().padStart(2,'0')}`;
  const formatDisplayDate = (d) => d.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' });
  const formatDisplayTime = (t) => t.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  const aiBreakdown = async () => {
    if (!title.trim()) { Alert.alert('Add a title first', 'Enter a task title before breaking it down.'); return; }
    setAiLoading(true);
    try {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 500,
          messages: [{
            role: 'user',
            content: `Break down this task into 3-5 actionable subtasks. Task: "${title}". ${desc ? `Context: ${desc}` : ''}
Return ONLY a JSON array of strings, no explanation. Example: ["Step 1", "Step 2", "Step 3"]`
          }]
        })
      });
      const data = await resp.json();
      const text = data.content?.[0]?.text || '[]';
      const clean = text.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(clean);
      const newSubs = parsed.map((s, i) => ({ id: Date.now().toString() + i, text: s, done: false }));
      setSubtasks(prev => [...prev, ...newSubs]);
    } catch (e) {
      Alert.alert('Error', 'Could not generate subtasks. Check your connection.');
    } finally {
      setAiLoading(false);
    }
  };

  const addSubtask    = () => {
    if (!newSubtask.trim()) return;
    setSubtasks(prev => [...prev, { id: Date.now().toString(), text: newSubtask.trim(), done: false }]);
    setNewSubtask('');
  };
  const toggleSubtask = (id) => setSubtasks(prev => prev.map(s => s.id === id ? { ...s, done: !s.done } : s));
  const removeSubtask = (id) => setSubtasks(prev => prev.filter(s => s.id !== id));

  const saveTask = async () => {
    if (!title.trim()) { Alert.alert('Error', 'Please enter a task title.'); return; }
    try {
      const stored = await AsyncStorage.getItem('pp_tasks');
      let tasks = stored ? JSON.parse(stored) : [];

      // Combine date + time into one ISO datetime string for accurate notification scheduling
      const combinedDateTime = new Date(date);
      combinedDateTime.setHours(time.getHours(), time.getMinutes(), 0, 0);

      if (editingTask) {
        tasks = tasks.map(t => t.id === editingTask.id
          ? { ...t, title, desc, date: formatDate(date), time: formatTime(time), datetime: combinedDateTime.toISOString(), priority, status, category, subtasks, effort }
          : t
        );
      } else {
        tasks.push({
          id: Date.now().toString(),
          title,
          desc,
          date: formatDate(date),
          time: formatTime(time),
          datetime: combinedDateTime.toISOString(), // used by notifications
          priority,
          status,
          category,
          subtasks,
          effort,
          createdAt: Date.now()
        });
      }

      await AsyncStorage.setItem('pp_tasks', JSON.stringify(tasks));

      // Reschedule notifications if user has them enabled
      const notifEnabled = await AsyncStorage.getItem('pp_notif_enabled');
      if (notifEnabled === 'true') {
        await rescheduleAllNotifications();
      }

      Alert.alert('Success', editingTask ? 'Task updated!' : 'Task added!');
      navigation.navigate('Home');
    } catch (e) {
      Alert.alert('Error', 'Failed to save task.');
    }
  };

  const priorities = ['high', 'medium', 'low'];
  const statuses   = ['pending', 'ongoing', 'completed'];
  const categories = ['', 'Work', 'Study', 'Personal', 'Health', 'Shopping'];
  const efforts    = [
    { key: 'quick',  label: '⚡ Quick', sub: '< 15 min' },
    { key: 'medium', label: '🔧 Medium', sub: '< 1 hr' },
    { key: 'deep',   label: '🧠 Deep', sub: '1+ hrs' },
  ];
  const priorityColor = { high: '#EF4444', medium: '#F59E0B', low: '#10B981' };
  const doneCount = subtasks.filter(s => s.done).length;

  return (
    <ScrollView style={[styles.container, { backgroundColor: c.bg }]} keyboardShouldPersistTaps="handled">

      <View style={styles.section}>
        <Text style={[styles.label, { color: c.label }]}>Task Title *</Text>
        <TextInput
          style={[styles.input, { backgroundColor: c.input, borderColor: c.border, color: c.textPrimary }]}
          placeholder="e.g. Finish research paper"
          placeholderTextColor={c.textMuted}
          value={title}
          onChangeText={setTitle}
        />
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: c.label }]}>Description</Text>
        <TextInput
          style={[styles.input, styles.textarea, { backgroundColor: c.input, borderColor: c.border, color: c.textPrimary }]}
          placeholder="Add more details..."
          placeholderTextColor={c.textMuted}
          value={desc}
          onChangeText={setDesc}
          multiline
          numberOfLines={3}
        />
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: c.label }]}>⏳ Effort Estimate</Text>
        <View style={styles.effortRow}>
          {efforts.map(e => (
            <TouchableOpacity
              key={e.key}
              style={[styles.effortBtn, { backgroundColor: c.pill, borderColor: c.border },
                effort === e.key && { backgroundColor: c.pillActive, borderColor: c.pillActive }]}
              onPress={() => setEffort(e.key)}
            >
              <Text style={[styles.effortLabel, { color: c.pillText }, effort === e.key && { color: c.pillTextActive }]}>{e.label}</Text>
              <Text style={[styles.effortSub, { color: c.textMuted }, effort === e.key && { color: c.pillTextActive }]}>{e.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.row2}>
        <View style={[styles.section, { flex: 1 }]}>
          <Text style={[styles.label, { color: c.label }]}>📅 Date</Text>
          <TouchableOpacity style={[styles.pickerBtn, { backgroundColor: c.pickerBtn, borderColor: c.border }]} onPress={() => setShowDatePicker(true)}>
            <Text style={[styles.pickerText, { color: c.pickerText }]}>{formatDisplayDate(date)}</Text>
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker value={date} mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(event, selected) => { setShowDatePicker(false); if (selected) setDate(selected); }}
            />
          )}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: c.label }]}>🕐 Time</Text>
        <TouchableOpacity style={[styles.pickerBtn, { backgroundColor: c.pickerBtn, borderColor: c.border }]} onPress={() => setShowTimePicker(true)}>
          <Text style={[styles.pickerText, { color: c.pickerText }]}>{formatDisplayTime(time)}</Text>
        </TouchableOpacity>
        {showTimePicker && (
          <DateTimePicker value={time} mode="time"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={(event, selected) => { setShowTimePicker(false); if (selected) setTime(selected); }}
          />
        )}
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: c.label }]}>Priority</Text>
        <View style={styles.optionRow}>
          {priorities.map(p => (
            <TouchableOpacity key={p}
              style={[styles.optionBtn, { backgroundColor: c.pill, borderColor: c.border },
                priority === p && { backgroundColor: priorityColor[p], borderColor: priorityColor[p] }]}
              onPress={() => setPriority(p)}
            >
              <Text style={[styles.optionText, { color: c.pillText }, priority === p && { color: '#fff' }]}>
                {p.charAt(0).toUpperCase() + p.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: c.label }]}>Status</Text>
        <View style={styles.optionRow}>
          {statuses.map(s => (
            <TouchableOpacity key={s}
              style={[styles.optionBtn, { backgroundColor: c.pill, borderColor: c.border },
                status === s && { backgroundColor: c.pillActive, borderColor: c.pillActive }]}
              onPress={() => setStatus(s)}
            >
              <Text style={[styles.optionText, { color: c.pillText }, status === s && { color: c.pillTextActive }]}>
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Text style={[styles.label, { color: c.label }]}>Category</Text>
        <View style={styles.optionRow}>
          {categories.map(cat => (
            <TouchableOpacity key={cat}
              style={[styles.optionBtn, { backgroundColor: c.pill, borderColor: c.border },
                category === cat && { backgroundColor: c.pillActive, borderColor: c.pillActive }]}
              onPress={() => setCategory(cat)}
            >
              <Text style={[styles.optionText, { color: c.pillText }, category === cat && { color: c.pillTextActive }]}>{cat || 'None'}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.subtaskHeader}>
          <Text style={[styles.label, { color: c.label }]}>🧩 Subtasks {subtasks.length > 0 ? `(${doneCount}/${subtasks.length})` : ''}</Text>
          <TouchableOpacity style={[styles.aiBtn, { backgroundColor: c.aiBtnBg }]} onPress={aiBreakdown} disabled={aiLoading}>
            {aiLoading
              ? <ActivityIndicator size="small" color="#fff" />
              : <Text style={styles.aiBtnText}>✨ AI Break Down</Text>
            }
          </TouchableOpacity>
        </View>

        {subtasks.length > 0 && (
          <View style={styles.subtaskProgress}>
            <View style={[styles.progressBar, { backgroundColor: c.subBar }]}>
              <View style={[styles.progressFill, { width: `${subtasks.length ? (doneCount / subtasks.length) * 100 : 0}%` }]} />
            </View>
            <Text style={styles.progressText}>{Math.round(subtasks.length ? (doneCount / subtasks.length) * 100 : 0)}%</Text>
          </View>
        )}

        {subtasks.map(s => (
          <View key={s.id} style={[styles.subtaskItem, { backgroundColor: c.subtaskItem, borderColor: c.subtaskBorder }]}>
            <TouchableOpacity onPress={() => toggleSubtask(s.id)} style={styles.subtaskCheck}>
              <Text style={styles.subtaskCheckText}>{s.done ? '✅' : '⬜️'}</Text>
            </TouchableOpacity>
            <Text style={[styles.subtaskText, { color: c.subtaskText }, s.done && { color: c.subtaskDone, textDecorationLine: 'line-through' }]}>{s.text}</Text>
            <TouchableOpacity onPress={() => removeSubtask(s.id)}>
              <Text style={[styles.subtaskRemove, { color: c.subtaskRemove }]}>✕</Text>
            </TouchableOpacity>
          </View>
        ))}

        <View style={styles.subtaskInputRow}>
          <TextInput
            style={[styles.subtaskInput, { backgroundColor: c.input, borderColor: c.border, color: c.textPrimary }]}
            placeholder="Add subtask..."
            placeholderTextColor={c.textMuted}
            value={newSubtask}
            onChangeText={setNewSubtask}
            onSubmitEditing={addSubtask}
          />
          <TouchableOpacity style={[styles.addSubBtn, { backgroundColor: c.pillActive }]} onPress={addSubtask}>
            <Text style={styles.addSubBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </View>

      <TouchableOpacity style={[styles.saveBtn, { backgroundColor: c.pillActive }]} onPress={saveTask}>
        <Text style={styles.saveBtnText}>{editingTask ? '✓ Update Task' : '+ Save Task'}</Text>
      </TouchableOpacity>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  section: { paddingHorizontal: 16, marginTop: 16 },
  row2: { flexDirection: 'row', gap: 8 },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  input: { borderRadius: 12, padding: 14, fontSize: 15, borderWidth: 1 },
  textarea: { height: 90, textAlignVertical: 'top' },
  pickerBtn: { borderRadius: 12, padding: 14, borderWidth: 1 },
  pickerText: { fontSize: 14, fontWeight: '500' },
  effortRow: { flexDirection: 'row', gap: 8 },
  effortBtn: { flex: 1, borderRadius: 12, padding: 12, alignItems: 'center', borderWidth: 1.5 },
  effortLabel: { fontSize: 13, fontWeight: '700' },
  effortSub: { fontSize: 11, marginTop: 2 },
  optionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 24, borderWidth: 1.5 },
  optionText: { fontSize: 13, fontWeight: '600' },
  subtaskHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  aiBtn: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 4 },
  aiBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  subtaskProgress: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },
  progressBar: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: '#4F46E5', borderRadius: 3 },
  progressText: { fontSize: 12, fontWeight: '700', color: '#4F46E5', width: 32 },
  subtaskItem: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, padding: 10, marginBottom: 6, borderWidth: 1 },
  subtaskCheck: { marginRight: 8 },
  subtaskCheckText: { fontSize: 16 },
  subtaskText: { flex: 1, fontSize: 14 },
  subtaskRemove: { fontSize: 14, paddingLeft: 8 },
  subtaskInputRow: { flexDirection: 'row', gap: 8, marginTop: 4 },
  subtaskInput: { flex: 1, borderRadius: 10, padding: 12, fontSize: 14, borderWidth: 1 },
  addSubBtn: { borderRadius: 10, width: 44, alignItems: 'center', justifyContent: 'center' },
  addSubBtnText: { color: '#fff', fontSize: 24, fontWeight: '300' },
  saveBtn: { borderRadius: 16, padding: 18, alignItems: 'center', marginHorizontal: 16, marginTop: 24 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '800', letterSpacing: 0.3 },
});