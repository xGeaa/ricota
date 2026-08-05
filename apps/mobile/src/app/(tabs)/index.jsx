import { View, Text, FlatList, TouchableOpacity, StyleSheet } from 'react-native';
import { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { api } from '../../services/api';
import { router } from 'expo-router';
import { theme } from '../../theme';
import { useTranslation } from 'react-i18next';
import { ConfirmModal } from '../../components/ui/ConfirmModal';

export default function HomeScreen() {
  const { t } = useTranslation();
  const { token } = useAuth();
  const [characters, setCharacters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await api.delete(`/characters/${deleteTarget.id}`, token);
    setCharacters(characters.filter(c => c.id !== deleteTarget.id));
    setDeleteTarget(null);
  };

  useEffect(() => {
    const fetchCharacters = async () => {
      if (!token) return;
      try {
        const data = await api.get('/characters', token);
        setCharacters(data.characters ?? []);
      } catch (error) {
        console.error('Error fetching characters:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchCharacters();
  }, [token]);

  if (loading) {
    return (
      <View style={styles.centered}>
        <Text style={styles.loadingText}>{t('common.loading')}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ConfirmModal
        visible={!!deleteTarget}
        title={t('characters.deleteTitle')}
        message={t('characters.deleteMessage', { name: deleteTarget?.name })}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
        confirmLabel={t('common.delete')}
      />

      <View style={styles.header}>
        <Text style={styles.title}>{t('characters.title')}</Text>
        <TouchableOpacity
          onPress={() => router.push('/(tabs)/sessions')}
          style={styles.sessionButton}
        >
          <Text style={styles.sessionButtonText}>🎲 {t('sessions.title')}</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={() => router.push('/(tabs)/create')}
        style={styles.newButton}
      >
        <Text style={styles.newButtonText}>{t('characters.new')}</Text>
      </TouchableOpacity>

      <FlatList
        data={characters}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View style={styles.characterCard}>
            <TouchableOpacity
              onPress={() => router.push(`/(tabs)/character/${item.id}`)}
              style={{ flex: 1 }}
            >
              <View style={styles.characterInfo}>
                <Text style={styles.characterName}>{item.name}</Text>
                <Text style={styles.characterMeta}>
                  {item.char_class ?? t('characters.noClass')} · {t('characters.level')} {item.level}
                </Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setDeleteTarget(item)}
              style={{ padding: theme.spacing.sm }}
            >
              <Text style={{ color: theme.colors.danger, fontSize: 18 }}>✕</Text>
            </TouchableOpacity>

            <Text style={styles.chevron}>›</Text>
          </View>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyText}>{t('characters.empty')}</Text>
            <Text style={styles.emptySubtext}>{t('characters.emptySubtext')}</Text>
          </View>
        }
        contentContainerStyle={{ paddingBottom: theme.spacing.xl }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
    padding: theme.spacing.lg,
    paddingTop: 60,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: theme.colors.background,
  },
  loadingText: {
    color: theme.colors.textSecondary,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  sessionButton: {
    backgroundColor: theme.colors.surfaceElevated,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  sessionButtonText: {
    color: theme.colors.accent,
    fontWeight: '600',
  },
  newButton: {
    backgroundColor: theme.colors.accent,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  newButtonText: {
    color: theme.colors.background,
    fontWeight: '700',
    fontSize: 15,
  },
  characterCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  characterInfo: {
    flex: 1,
  },
  characterName: {
    fontSize: 18,
    fontWeight: '600',
    color: theme.colors.textPrimary,
  },
  characterMeta: {
    fontSize: 13,
    color: theme.colors.textSecondary,
    marginTop: 2,
  },
  chevron: {
    fontSize: 24,
    color: theme.colors.textMuted,
  },
  empty: {
    alignItems: 'center',
    marginTop: theme.spacing.xl,
  },
  emptyText: {
    color: theme.colors.textSecondary,
    fontSize: 16,
  },
  emptySubtext: {
    color: theme.colors.textMuted,
    fontSize: 13,
    marginTop: theme.spacing.xs,
  },
});