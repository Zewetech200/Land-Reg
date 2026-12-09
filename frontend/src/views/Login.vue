<script setup lang="ts">
import { ref } from 'vue';
import axios from 'axios';
import { useRouter } from 'vue-router';
import { web3Service } from '../services/Web3Service';

const showPasswordLogin = ref(false);
const username = ref('');
const password = ref('');
const error = ref('');
const loading = ref(false);
const router = useRouter();

const loginWithPassword = async () => {
  loading.value = true;
  error.value = '';
  try {
    const response = await axios.post('http://localhost:3000/api/auth/login', {
      username: username.value,
      password: password.value
    });
    localStorage.setItem('token', response.data.token);
    localStorage.setItem('user', JSON.stringify(response.data.user));
    window.location.href = '/dashboard';
  } catch (err: any) {
    if (err.response && err.response.status === 403) {
      error.value = 'Your account is pending admin approval. Please check back later.';
    } else {
      error.value = err.response?.data?.error || 'Login failed';
    }
  } finally {
    loading.value = false;
  }
};

const connectWallet = async () => {
  // ... existing connectWallet logic ...
  loading.value = true;
  error.value = '';
  try {
    const address = await web3Service.connectWallet();
    
    // Check if user exists with this wallet
    try {
      const response = await axios.post('http://localhost:3000/api/auth/wallet-login', {
        wallet_address: address.toLowerCase()
      });
      
      localStorage.setItem('token', response.data.token);
      localStorage.setItem('user', JSON.stringify(response.data.user));
      window.location.href = '/dashboard';
    } catch (err: any) {
      if (err.response && err.response.status === 404) {
        // User not found, redirect to register with wallet address
        router.push({ path: '/register', query: { wallet: address } });
      } else {
        throw err;
      }
    }
  } catch (err: any) {
    console.error(err);
    if (err.response && err.response.status === 403) {
      error.value = 'Your account is pending admin approval. Please check back later.';
    } else {
      error.value = err.message || 'Failed to connect wallet';
    }
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div class="flex items-center justify-center min-h-[80vh] py-12">
    <div class="card-modern p-8 max-w-md w-full text-center">
      <div class="mb-8">
        <h2 class="text-2xl font-bold text-slate-900 mb-2">Welcome Back</h2>
        <p class="text-slate-600">Connect your MetaMask wallet to sign in</p>
      </div>
      
      <div v-if="error" class="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm mb-6 text-left">
        {{ error }}
      </div>
      
      <button @click="connectWallet" :disabled="loading" class="btn-primary w-full flex justify-center items-center gap-3 py-4 text-lg mb-6">
        <span v-if="loading && !showPasswordLogin" class="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
        <span v-else>🦊</span>
        <span>{{ loading && !showPasswordLogin ? 'Connecting...' : 'Connect MetaMask' }}</span>
      </button>

      <div class="border-t border-slate-200 pt-4">
        <button @click="showPasswordLogin = !showPasswordLogin" class="text-sm text-blue-600 font-medium hover:text-blue-700">
          {{ showPasswordLogin ? 'Hide Login' : 'Admin Login' }}
        </button>
      </div>

      <form v-if="showPasswordLogin" @submit.prevent="loginWithPassword" class="mt-6 space-y-4 text-left">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">Username</label>
          <input v-model="username" type="text" class="input-modern" required />
        </div>
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1">Password</label>
          <input v-model="password" type="password" class="input-modern" required />
        </div>
        <button type="submit" :disabled="loading" class="btn-secondary w-full">
          {{ loading ? 'Signing in...' : 'Sign In' }}
        </button>
      </form>
      
      <div class="mt-8 text-sm text-slate-500">
        By connecting your wallet, you agree to our Terms of Service and Privacy Policy.
      </div>
    </div>
  </div>
</template>
