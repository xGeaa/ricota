import { View, Text, FlatList, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { api } from '../../services/api';
import { router } from 'expo-router';
import { theme } from '../../theme';
import { ConfirmModal } from '../../components/ui/ConfirmModal';

export default function HomeScreen() {
  const { token } = useAuth();
  const [characters, setCharacters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);

  const createCharacter = async () => {
    if (!newName) return;
    const data = await api.post('/characters', { name: newName }, token);
    if (data.character) {
      setCharacters([...characters, data.character]);
      setNewName('');
      setShowForm(false);
    }
  };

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
        <Text style={styles.loadingText}>Cargando...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ConfirmModal
        visible={!!deleteTarget}
        title="Borrar personaje"
        message={`¿Seguro que quieres borrar a "${deleteTarget?.name}"? Esta acción no se puede deshacer.`}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
        confirmLabel="Borrar"
      />

      <View style={styles.header}>
        <Text style={styles.title}>Mis personajes</Text>
        <TouchableOpacity
          onPress={() => router.push('/(tabs)/sessions')}
          style={styles.sessionButton}
        >
          <Text style={styles.sessionButtonText}>🎲 Sesiones</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        onPress={() => setShowForm(!showForm)}
        style={styles.newButton}
      >
        <Text style={styles.newButtonText}>+ Nuevo personaje</Text>
      </TouchableOpacity>

      {showForm && (
        <View style={styles.form}>
          <TextInput
            style={styles.input}
            placeholder="Nombre del personaje"
            placeholderTextColor={theme.colors.textMuted}
            value={newName}
            onChangeText={setNewName}
          />
          <TouchableOpacity onPress={createCharacter} style={styles.createButton}>
            <Text style={styles.createButtonText}>Crear</Text>
          </TouchableOpacity>
        </View>
      )}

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
                  {item.char_class ?? 'Sin clase'} · Nivel {item.level}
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
            <Text style={styles.emptyText}>No tienes personajes todavía</Text>
            <Text style={styles.emptySubtext}>Crea uno para empezar tu aventura</Text>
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
  form: {
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  input: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    color: theme.colors.textPrimary,
    fontSize: 16,
  },
  createButton: {
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1,
    borderColor: theme.colors.accent,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
    alignItems: 'center',
  },
  createButtonText: {
    color: theme.colors.accent,
    fontWeight: '600',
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