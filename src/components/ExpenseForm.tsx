import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import type { TripExpense, TripParticipant } from '@types';
import Icon from 'react-native-vector-icons/MaterialIcons';

interface ExpenseFormProps {
  tripId: string;
  participants: TripParticipant[];
  onSubmit: (expense: Partial<TripExpense>) => Promise<void>;
  onCancel: () => void;
  placeId?: string;
  initialData?: TripExpense;
}

export default function ExpenseForm({
  tripId,
  participants,
  onSubmit,
  onCancel,
  placeId,
  initialData,
}: ExpenseFormProps) {
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [paidBy, setPaidBy] = useState('');
  const [splitMode, setSplitMode] = useState<'equal' | 'everyone' | 'people'>('equal');
  const [splitBetween, setSplitBetween] = useState<Set<string>>(new Set());
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);

  const commonCurrencies = [
    { code: 'USD', name: 'US Dollar', symbol: '$' },
    { code: 'EUR', name: 'Euro', symbol: '€' },
    { code: 'GBP', name: 'British Pound', symbol: '£' },
    { code: 'INR', name: 'Indian Rupee', symbol: '₹' },
    { code: 'JPY', name: 'Japanese Yen', symbol: '¥' },
    { code: 'AUD', name: 'Australian Dollar', symbol: 'A$' },
    { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$' },
    { code: 'CNY', name: 'Chinese Yuan', symbol: '¥' },
  ];

  useEffect(() => {
    if (initialData) {
      setAmount(initialData.amount.toString());
      setCurrency(initialData.currency || 'USD');
      setPaidBy(initialData.paidBy);
      setDescription(initialData.description || '');
      setSplitBetween(new Set(initialData.splitBetween || []));
      const allIds = participants.map((p) => p.uid || p.guestName || '').filter(Boolean);
      if (initialData.splitBetween.length === allIds.length) {
        setSplitMode('equal');
      } else if (initialData.splitBetween.length === participants.length) {
        setSplitMode('everyone');
      } else {
        setSplitMode('people');
      }
    } else {
      setCurrency('USD');
    }
  }, [initialData, participants]);

  useEffect(() => {
    if (splitMode === 'everyone' || splitMode === 'equal') {
      const allIds = participants.map((p) => p.uid || p.guestName || '').filter(Boolean);
      setSplitBetween(new Set(allIds));
    }
  }, [splitMode, participants]);

  const participantOptions = participants.map((p) => ({
    id: p.uid || p.guestName || '',
    label: p.isGuest ? p.guestName || 'Guest' : p.uid || 'Unknown',
  }));

  const toggleParticipant = (id: string) => {
    const newSet = new Set(splitBetween);
    if (newSet.has(id)) {
      newSet.delete(id);
    } else {
      newSet.add(id);
    }
    setSplitBetween(newSet);
  };

  const handleSubmit = async () => {
    if (!amount || !paidBy || splitBetween.size === 0) {
      Alert.alert('Error', 'Please fill all required fields');
      return;
    }

    setLoading(true);
    try {
      await onSubmit({
        tripId,
        amount: parseFloat(amount),
        currency,
        paidBy,
        splitBetween: Array.from(splitBetween),
        description: description || undefined,
        placeId: placeId || undefined,
      });
      if (!initialData) {
        setAmount('');
        setCurrency('USD');
        setPaidBy('');
        setSplitMode('equal');
        setSplitBetween(new Set());
        setDescription('');
      }
    } catch (error: any) {
      console.error(`Failed to ${initialData ? 'update' : 'create'} expense:`, error);
      Alert.alert('Error', `Failed to ${initialData ? 'update' : 'create'} expense`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.title}>{initialData ? 'Edit Expense' : 'Add Expense'}</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Currency *</Text>
        <View style={styles.pickerContainer}>
          <Text style={styles.pickerText}>{currency}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.currencyList}>
          {commonCurrencies.map((curr) => (
            <TouchableOpacity
              key={curr.code}
              style={[
                styles.currencyOption,
                currency === curr.code && styles.currencyOptionSelected,
              ]}
              onPress={() => setCurrency(curr.code)}
            >
              <Text
                style={[
                  styles.currencyText,
                  currency === curr.code && styles.currencyTextSelected,
                ]}
              >
                {curr.code}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Amount *</Text>
        <TextInput
          style={styles.input}
          value={amount}
          onChangeText={setAmount}
          placeholder="0.00"
          keyboardType="decimal-pad"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Paid By *</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.participantList}>
          {participantOptions.map((p) => (
            <TouchableOpacity
              key={p.id}
              style={[
                styles.participantOption,
                paidBy === p.id && styles.participantOptionSelected,
              ]}
              onPress={() => setPaidBy(p.id)}
            >
              <Text
                style={[
                  styles.participantText,
                  paidBy === p.id && styles.participantTextSelected,
                ]}
              >
                {p.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Split Mode *</Text>
        <View style={styles.radioGroup}>
          <TouchableOpacity
            style={styles.radioOption}
            onPress={() => setSplitMode('equal')}
          >
            <View style={styles.radio}>
              {splitMode === 'equal' && <View style={styles.radioSelected} />}
            </View>
            <Text style={styles.radioLabel}>Equal - Select people to split with</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.radioOption}
            onPress={() => setSplitMode('everyone')}
          >
            <View style={styles.radio}>
              {splitMode === 'everyone' && <View style={styles.radioSelected} />}
            </View>
            <Text style={styles.radioLabel}>Everyone - All trip participants</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.radioOption}
            onPress={() => setSplitMode('people')}
          >
            <View style={styles.radio}>
              {splitMode === 'people' && <View style={styles.radioSelected} />}
            </View>
            <Text style={styles.radioLabel}>Select People - Choose specific people</Text>
          </TouchableOpacity>
        </View>

        {(splitMode === 'equal' || splitMode === 'people') && (
          <View style={styles.splitBetweenContainer}>
            <Text style={styles.splitLabel}>
              {splitMode === 'equal'
                ? 'Select People to Split With (Equal Split)'
                : 'Select People to Split With *'}
            </Text>
            {participantOptions.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={styles.checkboxOption}
                onPress={() => toggleParticipant(p.id)}
              >
                <View style={styles.checkbox}>
                  {splitBetween.has(p.id) && <Icon name="check" size={16} color="#1976d2" />}
                </View>
                <Text style={styles.checkboxLabel}>{p.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        )}

        {splitMode === 'everyone' && (
          <View style={styles.infoBox}>
            <Text style={styles.infoText}>
              This expense will be split equally among all {participants.length} trip participants.
            </Text>
          </View>
        )}
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Description</Text>
        <TextInput
          style={[styles.input, styles.textArea]}
          value={description}
          onChangeText={setDescription}
          placeholder="What was this expense for?"
          multiline
          numberOfLines={3}
        />
      </View>

      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.button, styles.submitButton]}
          onPress={handleSubmit}
          disabled={loading}
        >
          <Text style={styles.submitButtonText}>
            {loading ? (initialData ? 'Updating...' : 'Adding...') : (initialData ? 'Update Expense' : 'Add Expense')}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.button, styles.cancelButton]} onPress={onCancel}>
          <Text style={styles.cancelButtonText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    padding: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 16,
  },
  field: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 8,
  },
  pickerContainer: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  pickerText: {
    fontSize: 16,
    color: '#212121',
  },
  currencyList: {
    marginTop: 8,
  },
  currencyOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginRight: 8,
    backgroundColor: '#fff',
  },
  currencyOptionSelected: {
    backgroundColor: '#1976d2',
    borderColor: '#1976d2',
  },
  currencyText: {
    fontSize: 14,
    color: '#212121',
  },
  currencyTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#212121',
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  participantList: {
    marginTop: 8,
  },
  participantOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    marginRight: 8,
    backgroundColor: '#fff',
  },
  participantOptionSelected: {
    backgroundColor: '#1976d2',
    borderColor: '#1976d2',
  },
  participantText: {
    fontSize: 14,
    color: '#212121',
  },
  participantTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  radioGroup: {
    marginTop: 8,
  },
  radioOption: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#1976d2',
    marginRight: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  radioSelected: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#1976d2',
  },
  radioLabel: {
    fontSize: 14,
    color: '#212121',
  },
  splitBetweenContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  splitLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#212121',
    marginBottom: 12,
  },
  checkboxOption: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#1976d2',
    marginRight: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxLabel: {
    fontSize: 14,
    color: '#212121',
  },
  infoBox: {
    backgroundColor: '#e3f2fd',
    padding: 12,
    borderRadius: 8,
    marginTop: 12,
  },
  infoText: {
    fontSize: 12,
    color: '#1976d2',
  },
  actions: {
    marginTop: 24,
    gap: 12,
  },
  button: {
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  submitButton: {
    backgroundColor: '#1976d2',
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  cancelButtonText: {
    color: '#757575',
    fontSize: 16,
  },
});



