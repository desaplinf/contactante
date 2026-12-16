import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { signedPhotoUrl } from '../lib/photos';
import { ID_COLOR_HEX, type IdColor } from '../lib/idColor';

export default function Avatar({ path, color, size = 56 }: { path: string | null; color: string; size?: number }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    signedPhotoUrl(path).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [path]);
  const border = ID_COLOR_HEX[color as IdColor] ?? ID_COLOR_HEX.amarillo;
  return (
    <View style={[styles.box, { width: size, height: size, borderRadius: size / 2, borderColor: border }]}>
      {url ? (
        <Image source={{ uri: url }} style={{ width: size - 6, height: size - 6, borderRadius: (size - 6) / 2 }} />
      ) : (
        <Text style={styles.hidden}>?</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 3, alignItems: 'center', justifyContent: 'center', backgroundColor: '#eee' },
  hidden: { fontSize: 20, color: '#999', fontWeight: '700' },
});
