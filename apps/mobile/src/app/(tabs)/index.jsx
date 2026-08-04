import { View, Text, FlatList, TouchableOpacity, TextInput } from 'react-native';
import { useState, useEffect } from 'react';
import { useAuth } from '../../store/AuthContext';
import { api } from '../../services/api';
import { router } from 'expo-router';


export default function HomeScreen() {
  const { token } = useAuth();
  const [characters, setCharacters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [newName, setNewName] = useState('');

  const createCharacter = async () => {
    if (!newName) return;
    const data = await api.post('/characters', { name: newName }, token);
    if (data.character) {
      setCharacters([...characters, data.character]);
      setNewName('');
      setShowForm(false);
    }
  };

  useEffect(() => {
    if (!token) return; 
    const fetchCharacters = async () => {
      console.log('token en fetchCharacters:', token);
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
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Cargando...</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 24, paddingTop: 60 }}>
      <Text style={{ fontSize: 28, fontWeight: 'bold', marginBottom: 24 }}>
        Mis personajes
      </Text>

      <TouchableOpacity
        onPress={() => setShowForm(true)}
        style={{ backgroundColor: '#000', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 24 }}
      >
        <Text style={{ color: '#fff', fontWeight: '600' }}>+ Nuevo personaje</Text>
      </TouchableOpacity>

      {showForm && (
        <View style={{ marginBottom: 16 }}>
          <TextInput
            style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 8 }}
            placeholder="Nombre del personaje"
            value={newName}
            onChangeText={setNewName}
          />
          <TouchableOpacity
            onPress={createCharacter}
            style={{ backgroundColor: '#000', borderRadius: 8, padding: 12, alignItems: 'center' }}
          >
            <Text style={{ color: '#fff' }}>Crear</Text>
          </TouchableOpacity>
        </View>
      )}

      <FlatList
        data={characters}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => router.push(`/(tabs)/character/${item.id}`)}>
            <View style={{ padding: 16, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, marginBottom: 12 }}>
              <Text style={{ fontSize: 18, fontWeight: '600' }}>{item.name}</Text>
              <Text style={{ color: '#666' }}>{item.char_class} · Nivel {item.level}</Text>
            </View>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <Text style={{ color: '#999', textAlign: 'center', marginTop: 40 }}>
            No tienes personajes todavía
          </Text>
        }
      />
    </View>
  );
}