import { View, Text, TouchableOpacity, TextInput, FlatList } from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { useAuth } from '../../store/AuthContext';
import { api } from '../../services/api';

export default function SessionsScreen() {
  const { token } = useAuth();
  const [sessionName, setSessionName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [characterId, setCharacterId] = useState('');
  const [createdSession, setCreatedSession] = useState(null);

  const createSession = async () => {
    if (!sessionName) return;
    const data = await api.post('/sessions', { name: sessionName }, token);
    if (data.session) {
      setCreatedSession(data.session);
    }
  };

  const joinSession = async () => {
  if (!inviteCode || !characterId) return;
  const data = await api.post('/sessions/join', { invite_code: inviteCode, character_id: characterId }, token);
  if (data.session) {
    // El jugador va a su ficha, no a la vista del GM
    router.push(`/(tabs)/character/${characterId}`);
  }
};

  return (
    <View style={{ flex: 1, padding: 24, paddingTop: 60 }}>
      <Text style={{ fontSize: 28, fontWeight: 'bold', marginBottom: 24 }}>Sesiones</Text>

      {/* Crear sesión */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginBottom: 12 }}>Crear sesión (GM)</Text>
      <TextInput
        style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 8 }}
        placeholder="Nombre de la sesión"
        value={sessionName}
        onChangeText={setSessionName}
      />
      <TouchableOpacity
        onPress={createSession}
        style={{ backgroundColor: '#000', borderRadius: 8, padding: 14, alignItems: 'center', marginBottom: 8 }}
      >
        <Text style={{ color: '#fff', fontWeight: '600' }}>Crear</Text>
      </TouchableOpacity>

      {createdSession && (
        <View style={{ backgroundColor: '#f0fdf4', borderRadius: 8, padding: 16, marginBottom: 24 }}>
          <Text style={{ color: '#166534', fontWeight: '600' }}>Sesión creada</Text>
          <Text style={{ color: '#166534', fontSize: 24, fontWeight: 'bold', marginTop: 4 }}>
            {createdSession.invite_code}
          </Text>
          <Text style={{ color: '#166534', fontSize: 12 }}>Comparte este código con tus jugadores</Text>
          <TouchableOpacity
            onPress={() => router.push(`/(tabs)/gm/${createdSession.id}`)}
            style={{ backgroundColor: '#166534', borderRadius: 8, padding: 12, alignItems: 'center', marginTop: 12 }}
          >
            <Text style={{ color: '#fff', fontWeight: '600' }}>Ir a la vista del GM</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Unirse a sesión */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginBottom: 12 }}>Unirse a sesión</Text>
      <TextInput
        style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 8 }}
        placeholder="Código de invitación"
        value={inviteCode}
        onChangeText={setInviteCode}
        autoCapitalize="characters"
      />
      <TextInput
        style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, marginBottom: 8 }}
        placeholder="ID de tu personaje"
        value={characterId}
        onChangeText={setCharacterId}
      />
      <TouchableOpacity
        onPress={joinSession}
        style={{ backgroundColor: '#000', borderRadius: 8, padding: 14, alignItems: 'center' }}
      >
        <Text style={{ color: '#fff', fontWeight: '600' }}>Unirse</Text>
      </TouchableOpacity>
    </View>
  );
}