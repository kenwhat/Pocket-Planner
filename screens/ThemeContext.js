import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const ThemeContext = createContext();

export function ThemeProvider({ children }) {
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem('pp_dark_mode').then(v => {
      if (v !== null) setDarkMode(v === 'true');
    });
  }, []);

  const toggleDarkMode = async (val) => {
    setDarkMode(val);
    await AsyncStorage.setItem('pp_dark_mode', val.toString());
  };

  return (
    <ThemeContext.Provider value={{ darkMode, toggleDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

// Returns a flat colors object for the current mode
export function useColors() {
  const { darkMode } = useTheme();
  return darkMode ? DARK : LIGHT;
}

const LIGHT = {
  // Backgrounds
  bg:          '#F8FAFC',
  card:        '#ffffff',
  hero:        '#1E3A5F',
  input:       '#ffffff',
  badge:       '#F3F4F6',
  pill:        '#ffffff',
  pillActive:  '#1E3A5F',
  toggleBg:    '#F3F4F6',
  divider:     '#F3F4F6',
  subBar:      '#F3F4F6',
  moodCard:    '#ffffff',
  statCard:    '#ffffff',
  filterPill:  '#ffffff',
  // Text
  textPrimary:   '#111827',
  textSecondary: '#6B7280',
  textMuted:     '#9CA3AF',
  textOnHero:    '#ffffff',
  textOnActive:  '#ffffff',
  pillText:      '#374151',
  pillTextActive:'#ffffff',
  label:         '#6B7280',
  // Borders
  border:      '#E5E7EB',
  borderLight: '#F3F4F6',
  // Specific
  actionArrow: '#D1D5DB',
  insightBorder: '#F3F4F6',
  featureBorder: '#F9FAFB',
  sectionTitle:  '#6B7280',
  empty:         '#9CA3AF',
  scoreRingBorder: '#22D3EE',
  scoreRingNum:    '#22D3EE',
  restoreBg:   '#DBEAFE',
  restoreText: '#1E40AF',
  deleteBg:    '#FEE2E2',
  deleteText:  '#991B1B',
  doneBadgeBg: '#D1FAE5',
  doneBadgeText: '#065F46',
  focusBarBg:  '#FFF7ED',
  focusBarText:'#EA580C',
  focusBarSub: '#92400E',
  focusBtnBg:  '#FFF7ED',
  focusBtnText:'#C2410C',
  stopBtnBg:   '#FEE2E2',
  stopBtnText: '#991B1B',
  doneBtnBg:   '#D1FAE5',
  doneBtnText: '#065F46',
  editBtnBg:   '#DBEAFE',
  editBtnText: '#1E40AF',
  aiBtnBg:     '#4F46E5',
  subtaskItem: '#ffffff',
  subtaskBorder:'#F3F4F6',
  subtaskText: '#374151',
  subtaskDone: '#9CA3AF',
  subtaskRemove:'#D1D5DB',
  pickerBtn:   '#ffffff',
  pickerText:  '#111827',
  timeChipBg:  '#EFF6FF',
  timeChipText:'#2563EB',
};

const DARK = {
  bg:          '#0F172A',
  card:        '#1E293B',
  hero:        '#0F172A',
  input:       '#1E293B',
  badge:       '#334155',
  pill:        '#1E293B',
  pillActive:  '#3B82F6',
  toggleBg:    '#1E293B',
  divider:     '#334155',
  subBar:      '#334155',
  moodCard:    '#1E293B',
  statCard:    '#1E293B',
  filterPill:  '#1E293B',
  textPrimary:   '#F1F5F9',
  textSecondary: '#94A3B8',
  textMuted:     '#64748B',
  textOnHero:    '#F1F5F9',
  textOnActive:  '#F1F5F9',
  pillText:      '#CBD5E1',
  pillTextActive:'#ffffff',
  label:         '#94A3B8',
  border:      '#334155',
  borderLight: '#1E293B',
  actionArrow: '#475569',
  insightBorder: '#334155',
  featureBorder: '#334155',
  sectionTitle:  '#94A3B8',
  empty:         '#64748B',
  scoreRingBorder: '#22D3EE',
  scoreRingNum:    '#22D3EE',
  restoreBg:   '#1E3A5F',
  restoreText: '#93C5FD',
  deleteBg:    '#450A0A',
  deleteText:  '#FCA5A5',
  doneBadgeBg: '#064E3B',
  doneBadgeText: '#6EE7B7',
  focusBarBg:  '#431407',
  focusBarText:'#FB923C',
  focusBarSub: '#FED7AA',
  focusBtnBg:  '#431407',
  focusBtnText:'#FB923C',
  stopBtnBg:   '#450A0A',
  stopBtnText: '#FCA5A5',
  doneBtnBg:   '#064E3B',
  doneBtnText: '#6EE7B7',
  editBtnBg:   '#1E3A5F',
  editBtnText: '#93C5FD',
  aiBtnBg:     '#4F46E5',
  subtaskItem: '#1E293B',
  subtaskBorder:'#334155',
  subtaskText: '#CBD5E1',
  subtaskDone: '#64748B',
  subtaskRemove:'#475569',
  pickerBtn:   '#1E293B',
  pickerText:  '#F1F5F9',
  timeChipBg:  '#1E3A5F',
  timeChipText:'#93C5FD',
};