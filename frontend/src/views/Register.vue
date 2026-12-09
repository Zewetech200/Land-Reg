<script setup lang="ts">
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { useRouter, useRoute } from 'vue-router';
import { web3Service } from '../services/Web3Service';

const route = useRoute();
const router = useRouter();

const form = ref({
  username: '',
  role: 'buyer',
  name: '',
  phone: '',
  wallet_address: '',
  nrc: ''
});
const error = ref('');
const loading = ref(false);
const connecting = ref(false);

onMounted(async () => {
  if (route.query.wallet) {
    form.value.wallet_address = route.query.wallet as string;
  } else {
    // Try to get address if already connected
    try {
      const address = await web3Service.getSignerAddress();
      form.value.wallet_address = address;
    } catch (e) {
      // Not connected, wait for user to click connect
    }
  }

  // Listen for account changes
  if ((window as any).ethereum) {
    (window as any).ethereum.on('accountsChanged', async (accounts: string[]) => {
      if (accounts.length > 0 && form.value.wallet_address) {
        // Account switched, prompt user
        const newAddress = accounts[0];
        if (newAddress.toLowerCase() !== form.value.wallet_address.toLowerCase()) {
          const reconnect = confirm(`MetaMask account changed to ${newAddress.substring(0, 6)}...${newAddress.substring(38)}. Would you like to use this account for registration?`);
          if (reconnect) {
            form.value.wallet_address = newAddress;
          }
        }
      }
    });
  }
});

const connectWallet = async () => {
  connecting.value = true;
  error.value = '';
  try {
    const address = await web3Service.connectWallet();
    form.value.wallet_address = address;
  } catch (err: any) {
    console.error(err);
    error.value = 'Failed to connect wallet: ' + err.message;
  } finally {
    connecting.value = false;
  }
};

const register = async () => {
  loading.value = true;
  error.value = '';
  try {
    // Generate a random password since we use wallet for auth
    const dummyPassword = Math.random().toString(36).slice(-8) + Math.random().toString(36).slice(-8);
    
    const payload = {
      ...form.value,
      wallet_address: form.value.wallet_address.toLowerCase(),
      password: dummyPassword
    };

    const response = await axios.post('http://localhost:3000/api/auth/register', payload);
    
    alert(response.data.message || 'Registration successful. Please wait for admin approval.');
    router.push('/login');
  } catch (err: any) {
    error.value = err.response?.data?.error || 'Registration failed';
  } finally {
    loading.value = false;
  }
};
</script>

<template>
  <div class="flex items-center justify-center min-h-[80vh] py-12">
    <div class="card-modern p-8 max-w-lg w-full">
      <div class="text-center mb-8">
        <h2 class="text-2xl font-bold text-slate-900 mb-2">Create Account</h2>
        <p class="text-slate-600">Complete your profile to join</p>
      </div>

      <!-- Connect Wallet Step -->
      <div v-if="!form.wallet_address" class="text-center space-y-6">
        <div class="p-6 bg-blue-50 rounded-xl border border-blue-100">
          <i class="fa-brands fa-ethereum text-4xl text-blue-600 mb-4"></i>
          <h3 class="text-lg font-semibold text-slate-900 mb-2">Connect Wallet Required</h3>
          <p class="text-slate-600 mb-6">You need to connect your MetaMask wallet to register an account.</p>
          
          <button @click="connectWallet" :disabled="connecting" class="btn-primary w-full flex justify-center items-center gap-2 py-3">
            <span v-if="connecting" class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
            <span>{{ connecting ? 'Connecting...' : 'Connect MetaMask' }}</span>
          </button>
        </div>
        
        <div class="text-sm text-slate-600">
          Already have an account? 
          <router-link to="/login" class="text-blue-600 font-medium hover:text-blue-700 hover:underline">
            Sign In
          </router-link>
        </div>
      </div>
      
      <!-- Registration Form -->
      <form v-else @submit.prevent="register" class="space-y-5">
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">Wallet Address</label>
          <div class="flex gap-2">
            <input v-model="form.wallet_address" type="text" class="input-modern bg-slate-100 text-slate-500 cursor-not-allowed flex-1" readonly />
            <button type="button" @click="connectWallet" class="px-3 py-2 text-sm text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
              Change
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Full Name</label>
            <input v-model="form.name" type="text" class="input-modern" placeholder="Samson Njovu" required />
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Phone Number</label>
            <input v-model="form.phone" type="text" class="input-modern" placeholder="+260..." required />
          </div>
        </div>
        
        <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">Username</label>
            <input v-model="form.username" type="text" class="input-modern" placeholder="Choose a username" required />
          </div>
          <div>
            <label class="block text-sm font-medium text-slate-700 mb-1.5">NRC Number</label>
            <input v-model="form.nrc" type="text" class="input-modern" placeholder="123456/78/9" required />
          </div>
        </div>
        
        <div>
          <label class="block text-sm font-medium text-slate-700 mb-1.5">I want to...</label>
          <select v-model="form.role" class="select-modern">
            <option value="buyer">Buy Land (Buyer)</option>
            <option value="seller">Sell Land (Seller)</option>
          </select>
        </div>
        
        <div v-if="error" class="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
          {{ error }}
        </div>
        
        <button type="submit" :disabled="loading" class="btn-primary w-full flex justify-center items-center gap-2 shadow-lg shadow-blue-200">
          <span v-if="loading" class="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
          <span>{{ loading ? 'Complete Registration' : 'Complete Registration' }}</span>
        </button>
      </form>
      
      <div class="mt-6 text-center text-sm text-slate-600">
        <router-link to="/login" class="text-blue-600 font-medium hover:text-blue-700 hover:underline">
          Back to Login
        </router-link>
      </div>
    </div>
  </div>
</template>
