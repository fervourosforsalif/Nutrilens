import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";

const API_URL =
  "https://rphu309rsl.execute-api.eu-north-1.amazonaws.com/default/myfirstlambda";

export default function HomeScreen() {
  const [loading, setLoading] = useState(false);

  // ✅ Simple working scan button
  const scanFood = () => {
    Alert.alert("Scan", "Scan button clicked!");
  };

  // ✅ AWS save (already working)
  const saveToAWS = async () => {
    try {
      setLoading(true);

      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "Expo User",
        }),
      });

      const data = await response.json();

      Alert.alert("Success", JSON.stringify(data));
    } catch (error) {
      console.log(error);
      Alert.alert("Error", "Failed to save");
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Scan Food</Text>

      <TouchableOpacity style={styles.button} onPress={scanFood}>
        <Text style={styles.buttonText}>Scan Food</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.awsButton} onPress={saveToAWS}>
        <Text style={styles.buttonText}>
          {loading ? "Saving..." : "Save to AWS"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: "center",
    padding: 20,
  },
  title: {
    fontSize: 22,
    marginBottom: 20,
    textAlign: "center",
  },
  button: {
    backgroundColor: "#007AFF",
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
  },
  awsButton: {
    backgroundColor: "#34C759",
    padding: 15,
    borderRadius: 10,
  },
  buttonText: {
    color: "#fff",
    textAlign: "center",
    fontSize: 16,
  },
});