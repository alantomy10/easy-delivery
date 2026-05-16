import React, { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { MaterialIcons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';
import { COLORS } from './src/constants/theme';
import { AuthProvider, useAuth } from './src/store/authStore';

// Auth Screens
import SplashScreen from './src/screens/SplashScreen';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import OTPVerificationScreen from './src/screens/OTPVerificationScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';

// Agent Screens
import AgentDashboardScreen from './src/screens/agent/AgentDashboardScreen';
import AgentOrdersScreen from './src/screens/agent/AgentOrdersScreen';
import AgentOrderDetailsScreen from './src/screens/agent/AgentOrderDetailsScreen';
import AgentRouteScreen from './src/screens/agent/AgentRouteScreen';
import AgentDeliveryCompleteScreen from './src/screens/agent/AgentDeliveryCompleteScreen';
import AgentProfileScreen from './src/screens/agent/AgentProfileScreen';

// Manager Screens
import ManagerDashboardScreen from './src/screens/manager/ManagerDashboardScreen';
import ManagerOrdersScreen from './src/screens/manager/ManagerOrdersScreen';
import ManagerCreateOrderScreen from './src/screens/manager/ManagerCreateOrderScreen';
import ManagerAgentsScreen from './src/screens/manager/ManagerAgentsScreen';
import ManagerAddAgentScreen from './src/screens/manager/ManagerAddAgentScreen';
import ManagerZonesScreen from './src/screens/manager/ManagerZonesScreen';
import ManagerRoutePlannerScreen from './src/screens/manager/ManagerRoutePlannerScreen';
import ManagerLiveTrackingScreen from './src/screens/manager/ManagerLiveTrackingScreen';
import ManagerAgentDetailsScreen from './src/screens/manager/ManagerAgentDetailsScreen';

const Stack = createNativeStackNavigator();
const AgentTab = createBottomTabNavigator();
const ManagerTab = createBottomTabNavigator();
const AgentStack = createNativeStackNavigator();
const ManagerStack = createNativeStackNavigator();

// --- Agent Tab Navigator ---
function AgentTabs() {
  return (
    <AgentTab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let icon: keyof typeof MaterialIcons.glyphMap = 'home';
          if (route.name === 'AgentDashboard') icon = 'dashboard';
          else if (route.name === 'AgentOrders') icon = 'inventory-2';
          else if (route.name === 'AgentRoute') icon = 'map';
          else if (route.name === 'AgentProfile') icon = 'person';
          return <MaterialIcons name={icon} size={size} color={color} />;
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.slate400,
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopColor: `${COLORS.primary}1a`,
          height: 60,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        headerShown: false,
      })}
    >
      <AgentTab.Screen name="AgentDashboard" component={AgentDashboardScreen} options={{ tabBarLabel: 'Home' }} />
      <AgentTab.Screen name="AgentOrders" component={AgentOrdersScreen} options={{ tabBarLabel: 'Orders' }} />
      <AgentTab.Screen name="AgentRoute" component={AgentRouteScreen} options={{ tabBarLabel: 'Route' }} />
      <AgentTab.Screen name="AgentProfile" component={AgentProfileScreen} options={{ tabBarLabel: 'Profile' }} />
    </AgentTab.Navigator>
  );
}

// --- Manager Tab Navigator ---
function ManagerTabs() {
  return (
    <ManagerTab.Navigator
      screenOptions={({ route }) => ({
        tabBarIcon: ({ color, size }) => {
          let icon: keyof typeof MaterialIcons.glyphMap = 'home';
          if (route.name === 'ManagerDashboard') icon = 'dashboard';
          else if (route.name === 'ManagerOrders') icon = 'inventory-2';
          else if (route.name === 'ManagerAgents') icon = 'group';
          else if (route.name === 'ManagerZones') icon = 'map';
          else if (route.name === 'ManagerLiveTracking') icon = 'my-location';
          return <MaterialIcons name={icon} size={size} color={color} />;
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.slate400,
        tabBarStyle: {
          backgroundColor: COLORS.white,
          borderTopColor: `${COLORS.primary}1a`,
          height: 60,
          paddingBottom: 8,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600' },
        headerShown: false,
      })}
    >
      <ManagerTab.Screen name="ManagerDashboard" component={ManagerDashboardScreen} options={{ tabBarLabel: 'Home' }} />
      <ManagerTab.Screen name="ManagerOrders" component={ManagerOrdersScreen} options={{ tabBarLabel: 'Orders' }} />
      <ManagerTab.Screen name="ManagerAgents" component={ManagerAgentsScreen} options={{ tabBarLabel: 'Agents' }} />
      <ManagerTab.Screen name="ManagerZones" component={ManagerZonesScreen} options={{ tabBarLabel: 'Zones' }} />
      <ManagerTab.Screen name="ManagerLiveTracking" component={ManagerLiveTrackingScreen} options={{ tabBarLabel: 'Tracking' }} />
    </ManagerTab.Navigator>
  );
}

// --- Agent Stack (tabs + sub-screens) ---
function AgentNavigator() {
  return (
    <AgentStack.Navigator screenOptions={{ headerStyle: { backgroundColor: COLORS.white }, headerTintColor: COLORS.slate900, headerTitleStyle: { fontWeight: '700' } }}>
      <AgentStack.Screen name="AgentTabs" component={AgentTabs} options={{ headerShown: false }} />
      <AgentStack.Screen name="AgentOrderDetails" component={AgentOrderDetailsScreen} options={{ title: 'Order Details' }} />
      <AgentStack.Screen name="AgentDeliveryComplete" component={AgentDeliveryCompleteScreen} options={{ title: 'Delivery Complete', headerShown: false }} />
    </AgentStack.Navigator>
  );
}

// --- Manager Stack (tabs + sub-screens) ---
function ManagerNavigator() {
  return (
    <ManagerStack.Navigator screenOptions={{ headerStyle: { backgroundColor: COLORS.white }, headerTintColor: COLORS.slate900, headerTitleStyle: { fontWeight: '700' } }}>
      <ManagerStack.Screen name="ManagerTabs" component={ManagerTabs} options={{ headerShown: false }} />
      <ManagerStack.Screen name="ManagerCreateOrder" component={ManagerCreateOrderScreen} options={{ title: 'Create Order' }} />
      <ManagerStack.Screen name="ManagerAddAgent" component={ManagerAddAgentScreen} options={{ title: 'Add Agent' }} />
      <ManagerStack.Screen name="ManagerRoutePlanner" component={ManagerRoutePlannerScreen} options={{ title: 'Route Planner' }} />
      <ManagerStack.Screen name="ManagerAgentDetails" component={ManagerAgentDetailsScreen} options={{ title: 'Agent Details' }} />
    </ManagerStack.Navigator>
  );
}

// --- Root Navigator ---
function RootNavigator() {
  const { isLoading, isSignedIn, role } = useAuth();
  const [showSplash, setShowSplash] = useState(true);

  if (isLoading || showSplash) {
    if (isLoading) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.backgroundLight }}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      );
    }
    return <SplashScreen onFinish={() => setShowSplash(false)} />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {!isSignedIn ? (
        <>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="OTPVerification" component={OTPVerificationScreen} />
          <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        </>
      ) : role === 'agent' ? (
        <Stack.Screen name="AgentRoot" component={AgentNavigator} />
      ) : (
        <Stack.Screen name="ManagerRoot" component={ManagerNavigator} />
      )}
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <StatusBar style="dark" />
        <RootNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}
