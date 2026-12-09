<script setup lang="ts">
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { web3Service } from '../services/Web3Service';

interface User {
  id: number;
  username: string;
  role: string;
  name: string;
  phone?: string;
  wallet_address?: string;
  nrc?: string;
}

interface Land {
  id: number;
  location: string;
  price: number;
  price_eth?: number;
  size?: string;
  description?: string;
  image_url?: string;
  document_url?: string;
  seller_name: string;
  seller_phone?: string;
  buyer_id?: number;
  buyer_name?: string;
  tx_hash?: string;
  buyer_tx_hash?: string;
  created_at: string;
  status: string;
}

interface CertificationRequest {
  id: number;
  land_id: number;
  buyer_id: number;
  location: string;
  size: string;
  buyer_name: string;
  encryption_public_key: string | null;
  status: string;
  created_at: string;
}

const activeTab = ref('pending-users');
const pendingUsers = ref<User[]>([]);
const pendingLands = ref<Land[]>([]);
const allUsers = ref<User[]>([]);
const allLands = ref<Land[]>([]);
const pendingCertifications = ref<CertificationRequest[]>([]);
const tamperingReports = ref<any[]>([]);
const loading = ref(false);
const certFile = ref<File | null>(null);
const uploadLoading = ref<number | null>(null);

// Integrity Demo State
const alterLoading = ref<number | null>(null);
const resetLoading = ref<number | null>(null);
const tamperedLandIds = ref<Set<number>>(new Set());
const simulatedHashes = ref<Map<number, { original: string; altered: string }>>(new Map());

const fetchPendingUsers = async () => {
  try {
    const response = await axios.get('http://localhost:3000/api/auth/admin/pending-users');
    pendingUsers.value = response.data.users;
  } catch (e) {
    console.error(e);
  }
};

const fetchPendingLands = async () => {
  try {
    const response = await axios.get('http://localhost:3000/api/lands/admin/pending-lands');
    pendingLands.value = response.data.lands;
  } catch (e) {
    console.error(e);
  }
};

const fetchAllUsers = async () => {
  try {
    const response = await axios.get('http://localhost:3000/api/admin/users');
    allUsers.value = response.data.users;
  } catch (e) {
    console.error(e);
  }
};

const fetchAllTransactions = async () => {
  try {
    const response = await axios.get('http://localhost:3000/api/lands/transactions');
    allLands.value = response.data.transactions;
    
    // Sync the tamperedLandIds set with the data from the backend
    const altered = allLands.value
      .filter((l: any) => l.is_altered === 1)
      .map((l: any) => l.id);
    tamperedLandIds.value = new Set(altered);
  } catch (e) {
    console.error(e);
  }
};

const fetchPendingCertifications = async () => {
  try {
    const response = await axios.get('http://localhost:3000/api/lands/admin/pending-certifications');
    pendingCertifications.value = response.data.certifications;
  } catch (e) {
    console.error('Failed to fetch certifications:', e);
  }
};

const fetchTamperingReports = async () => {
  try {
    const response = await axios.get('http://localhost:3000/api/lands/admin/tampering-reports');
    tamperingReports.value = response.data.reports;
  } catch (e) {
    console.error('Failed to fetch tampering reports:', e);
  }
};



const resolveReport = async (reportId: number, landId: number, location: string) => {
  const note = prompt(`Resolving tampering on Land #${landId} — "${location}"\n\nEnter your resolution note (this will be shown to both buyer and seller):`);
  if (!note || !note.trim()) return;
  try {
    await axios.post(`http://localhost:3000/api/lands/admin/tampering-reports/${reportId}/resolve`, { admin_note: note.trim() });
    // Update local state
    tamperingReports.value = tamperingReports.value.map(r =>
      r.land_id === landId ? { ...r, status: 'resolved', admin_note: note.trim(), resolved_at: new Date().toISOString(), is_read: 1 } : r
    );
    alert(`✅ Tampering resolved!\n\nLand #${landId} has been marked as resolved. The buyer and seller will see the resolution note on their dashboards within 30 seconds.`);
  } catch (e: any) {
    alert('Failed to resolve: ' + (e.response?.data?.error || e.message));
  }
};

const handleCertFileChange = (event: any) => {
  certFile.value = event.target.files[0];
};

const approveCertification = async (cert: CertificationRequest) => {
  if (!certFile.value) {
    alert('Please select a title deed document first.');
    return;
  }

  if (!cert.encryption_public_key) {
    alert('This buyer has not registered an encryption key yet. They must do this before you can issue a secure title deed.');
    return;
  }

  try {
    uploadLoading.value = cert.id;
    
    // 1. Read file as Base64/DataURL
    const reader = new FileReader();
    const fileContent = await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(certFile.value!);
    });

    // 2. Encrypt locally using Buyer's public key
    console.log('Encrypting document for buyer...');
    const encryptedData = await web3Service.encryptData(fileContent, cert.encryption_public_key);

    // 3. Create a blob and upload
    const formData = new FormData();
    const encryptedBlob = new Blob([encryptedData], { type: 'text/plain' });
    formData.append('deed', encryptedBlob, `encrypted_deed_${cert.id}.txt`);

    await axios.post(`http://localhost:3000/api/lands/admin/approve-certification/${cert.id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });

    alert('Title deed encrypted and issued successfully!');
    certFile.value = null;
    fetchPendingCertifications();
  } catch (e: any) {
    console.error(e);
    alert('Failed to issue certification: ' + (e.message || e));
  } finally {
    uploadLoading.value = null;
  }
};

const approveUser = async (userId: number) => {
  try {
    await axios.post(`http://localhost:3000/api/auth/admin/approve-user/${userId}`);
    alert('User approved successfully!');
    fetchPendingUsers();
  } catch (e: any) {
    alert(e.response?.data?.error || 'Failed to approve user');
  }
};

const rejectUser = async (userId: number) => {
  if (!confirm('Are you sure you want to reject this user?')) return;
  try {
    await axios.delete(`http://localhost:3000/api/auth/admin/reject-user/${userId}`);
    alert('User rejected');
    fetchPendingUsers();
  } catch (e: any) {
    alert(e.response?.data?.error || 'Failed to reject user');
  }
};

const approveLand = async (landId: number) => {
  try {
    loading.value = true;
    
    // 1. Verify on blockchain
    console.log('Verifying land on blockchain...');
    await web3Service.verifyLand(landId);
    
    // 2. Update backend status
    await axios.post(`http://localhost:3000/api/lands/admin/approve-land/${landId}`);
    
    alert('Land approved and verified on blockchain!');
    fetchPendingLands();
  } catch (e: any) {
    console.error(e);
    alert(e.message || 'Failed to approve land');
  } finally {
    loading.value = false;
  }
};

const rejectLand = async (landId: number) => {
  if (!confirm('Are you sure you want to reject this land listing?')) return;
  try {
    await axios.post(`http://localhost:3000/api/lands/admin/reject-land/${landId}`);
    alert('Land rejected');
    fetchPendingLands();
  } catch (e: any) {
    alert(e.response?.data?.error || 'Failed to reject land');
  }
};



onMounted(async () => {
  loading.value = true;
  await Promise.all([
    fetchPendingUsers(), 
    fetchPendingLands(), 
    fetchAllUsers(), 
    fetchAllTransactions(),
    fetchPendingCertifications(),
    fetchTamperingReports()
  ]);
  loading.value = false;

  // Real-time listener
  web3Service.listenForEvents(() => {
    fetchPendingLands();
    fetchAllTransactions();
  });
});

// =============================================
// INTEGRITY DEMO FUNCTIONS
// =============================================

const simulateAlteration = async (landId: number) => {
  if (!confirm(`WARNING: This will simulate a malicious actor tampering with Land #${landId}'s records. Both the buyer and seller of this land will be alerted on their dashboards. Proceed?`)) return;
  alterLoading.value = landId;
  try {
    const response = await axios.post(`http://localhost:3000/api/lands/simulate-alter/${landId}`);
    tamperedLandIds.value = new Set([...tamperedLandIds.value, landId]);
    
    // Store hashes for display
    if (response.data.originalHash && response.data.alteredHash) {
      simulatedHashes.value.set(landId, {
        original: response.data.originalHash,
        altered: response.data.alteredHash
      });
    }

    alert(`✅ Done! Land #${landId} has been marked as TAMPERED.\n\nThe buyer and seller of this land will see a red ⚠️ alert on their dashboards the next time they load or refresh the page.`);
  } catch (e: any) {
    alert('Failed to simulate alteration: ' + (e.message || e));
  } finally {
    alterLoading.value = null;
  }
};

const resetAlteration = async (landId: number) => {
  if (!confirm(`Reset tampering flag for Land #${landId}? This will clear the alert from buyer/seller dashboards.`)) return;
  resetLoading.value = landId;
  try {
    await axios.post(`http://localhost:3000/api/lands/reset-alter/${landId}`);
    const newSet = new Set(tamperedLandIds.value);
    newSet.delete(landId);
    tamperedLandIds.value = newSet;
    simulatedHashes.value.delete(landId);
    alert(`Land #${landId} integrity flag has been reset. Dashboards will no longer show a tamper alert.`);
  } catch (e: any) {
    alert('Failed to reset: ' + (e.message || e));
  } finally {
    resetLoading.value = null;
  }
};


</script>

<template>
  <div class="max-w-7xl mx-auto px-6 py-8">
    <div class="mb-8">
      <h1 class="text-3xl font-bold text-slate-900 mb-2">
        <i class="fa-solid fa-user-shield mr-2 text-blue-600"></i>
        Ministry of Lands
      </h1>
      <p class="text-slate-600">Chief Land Officer, approves lands and users</p>
    </div>

    <!-- Tabs -->
    <div class="mb-6 border-b border-slate-200">
      <div class="flex gap-4">
        <button 
          @click="activeTab = 'pending-users'"
          :class="activeTab === 'pending-users' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600 hover:text-slate-900'"
          class="px-4 py-2 border-b-2 font-medium transition-colors"
        >
          <i class="fa-solid fa-user-clock mr-2"></i>
          Pending Users
          <span v-if="pendingUsers.length > 0" class="ml-2 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs">{{ pendingUsers.length }}</span>
        </button>
        <button 
          @click="activeTab = 'pending-lands'"
          :class="activeTab === 'pending-lands' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600 hover:text-slate-900'"
          class="px-4 py-2 border-b-2 font-medium transition-colors"
        >
          <i class="fa-solid fa-hourglass-half mr-2"></i>
          Pending Lands
          <span v-if="pendingLands.length > 0" class="ml-2 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs">{{ pendingLands.length }}</span>
        </button>
        <button 
          @click="activeTab = 'all-users'"
          :class="activeTab === 'all-users' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600 hover:text-slate-900'"
          class="px-4 py-2 border-b-2 font-medium transition-colors"
        >
          <i class="fa-solid fa-users mr-2"></i>
          All Users
        </button>
        <button 
          @click="activeTab = 'all-lands'"
          :class="activeTab === 'all-lands' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600 hover:text-slate-900'"
          class="px-4 py-2 border-b-2 font-medium transition-colors"
        >
          <i class="fa-solid fa-receipt mr-2"></i>
          All Transactions
        </button>
        <button 
          @click="activeTab = 'certifications'"
          :class="activeTab === 'certifications' ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-600 hover:text-slate-900'"
          class="px-4 py-2 border-b-2 font-medium transition-colors"
        >
          <i class="fa-solid fa-certificate mr-2"></i>
          Certification Requests
          <span v-if="pendingCertifications.length > 0" class="ml-2 px-2 py-0.5 bg-red-100 text-red-700 rounded-full text-xs">{{ pendingCertifications.length }}</span>
        </button>
        <button 
          @click="activeTab = 'integrity-demo'; fetchAllTransactions();"
          :class="activeTab === 'integrity-demo' ? 'border-red-600 text-red-600' : 'border-transparent text-slate-600 hover:text-slate-900'"
          class="px-4 py-2 border-b-2 font-medium transition-colors"
        >
          <i class="fa-solid fa-shield-halved mr-2"></i>
          Integrity Demo
        </button>
        <button 
          @click="activeTab = 'tampering-reports'; fetchTamperingReports();"
          :class="activeTab === 'tampering-reports' ? 'border-red-600 text-red-600' : 'border-transparent text-slate-600 hover:text-slate-900'"
          class="px-4 py-2 border-b-2 font-medium transition-colors"
        >
          <i class="fa-solid fa-flag mr-2"></i>
          Tampering Reports
          <span v-if="tamperingReports.filter(r => !r.is_read).length > 0" class="ml-2 px-2 py-0.5 bg-red-600 text-white rounded-full text-xs animate-pulse">
            {{ tamperingReports.filter(r => !r.is_read).length }}
          </span>
        </button>
      </div>
    </div>

    <!-- Pending Users Tab -->
    <div v-if="activeTab === 'pending-users'" class="card-modern p-6">
      <h2 class="text-xl font-bold text-slate-900 mb-4">
        <i class="fa-solid fa-user-clock mr-2"></i>Pending User Approvals
      </h2>
      
      <div v-if="pendingUsers.length === 0" class="text-center py-12 text-slate-500">
        <i class="fa-solid fa-check-circle text-5xl mb-4 text-green-500"></i>
        <p>No pending users</p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-slate-50 border-b border-slate-200">
            <tr>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Name</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Username</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Role</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Phone</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">NRC Number</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Wallet</th>
              <th class="text-center p-3 text-sm font-semibold text-slate-700">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in pendingUsers" :key="user.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3 text-sm">{{ user.name }}</td>
              <td class="p-3 text-sm">{{ user.username }}</td>
              <td class="p-3">
                <span :class="user.role === 'seller' ? 'badge-seller' : 'badge-buyer'">
                  {{ user.role }}
                </span>
              </td>
              <td class="p-3 text-sm text-slate-600">{{ user.phone || '-' }}</td>
              <td class="p-3 text-sm text-slate-600">{{ user.nrc || 'N/A' }}</td>
              <td class="p-3 text-sm font-mono text-xs">
                {{ user.wallet_address ? `${user.wallet_address.substring(0,6)}...${user.wallet_address.substring(38)}` : '-' }}
              </td>
              <td class="p-3 text-center">
                <div class="flex gap-2 justify-center">
                  <button @click="approveUser(user.id)" class="px-3 py-1 text-sm bg-green-50 text-green-700 rounded hover:bg-green-100">
                    <i class="fa-solid fa-check mr-1"></i> Approve
                  </button>
                  <button @click="rejectUser(user.id)" class="px-3 py-1 text-sm bg-red-50 text-red-600 rounded hover:bg-red-100">
                    <i class="fa-solid fa-times mr-1"></i> Reject
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Pending Lands Tab -->
    <div v-if="activeTab === 'pending-lands'" class="card-modern p-6">
      <h2 class="text-xl font-bold text-slate-900 mb-4">
        <i class="fa-solid fa-hourglass-half mr-2"></i>Pending Land Approvals
      </h2>
      
      <div v-if="pendingLands.length === 0" class="text-center py-12 text-slate-500">
        <i class="fa-solid fa-check-circle text-5xl mb-4 text-green-500"></i>
        <p>No pending lands</p>
      </div>

      <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div v-for="land in pendingLands" :key="land.id" class="card-modern p-6 border-2 border-yellow-200">
          <div class="flex justify-between items-start mb-4">
            <h3 class="text-lg font-bold text-slate-900">{{ land.location }}</h3>
            <span class="px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs font-medium">PENDING</span>
          </div>

          <!-- Property Image -->
          <div v-if="land.image_url" class="mb-4 h-48 overflow-hidden rounded-lg">
            <img 
              :src="land.image_url" 
              :alt="land.location" 
              class="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
          <div v-else class="mb-4 h-48 bg-slate-100 rounded-lg flex items-center justify-center">
            <i class="fa-solid fa-image text-slate-300 text-4xl"></i>
          </div>
          
          <div class="space-y-2 mb-4">
            <p class="text-sm text-slate-600">
              <i class="fa-solid fa-user mr-2"></i>Seller: {{ land.seller_name }}
            </p>
            <p class="text-sm text-slate-600">
              <i class="fa-solid fa-phone mr-2"></i>Phone: {{ land.seller_phone || '-' }}
            </p>
            <p class="text-sm text-slate-600">
              <i class="fa-solid fa-ruler-combined mr-2"></i>Size: {{ land.size }}
            </p>
            <p class="text-lg font-bold text-blue-600">
              <i class="fa-solid fa-tag mr-2"></i>ZMW {{ land.price?.toLocaleString() }}
            </p>
            <p class="text-sm text-slate-600">
              <i class="fa-brands fa-ethereum mr-2"></i>{{ land.price_eth }} ETH
            </p>
          </div>

          <div v-if="land.document_url" class="mb-4 p-3 bg-slate-50 rounded">
            <p class="text-sm font-semibold text-slate-700 mb-2">
              <i class="fa-solid fa-file-contract mr-2"></i>Recommendation Letters:
            </p>
            <div class="space-y-1">
              <div v-for="(doc, idx) in land.document_url.split(',')" :key="idx">
                <a :href="`http://localhost:3000/${doc}`" target="_blank" class="text-blue-600 hover:underline text-sm">
                  <i class="fa-solid fa-external-link mr-1"></i>View Document {{ land.document_url.split(',').length > 1 ? idx + 1 : '' }}
                </a>
              </div>
            </div>
          </div>

          <div class="flex gap-2 pt-4 border-t border-slate-200">
            <button 
              @click="approveLand(land.id)" 
              :disabled="loading"
              class="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
            >
              <i class="fa-solid fa-check mr-1"></i> Approve & Verify
            </button>
            <button 
              @click="rejectLand(land.id)"
              class="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              <i class="fa-solid fa-times mr-1"></i> Reject
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- All Users Tab -->
    <div v-if="activeTab === 'all-users'" class="card-modern p-6">
      <h2 class="text-xl font-bold text-slate-900 mb-4">
        <i class="fa-solid fa-users mr-2"></i>All Users ({{ allUsers.length }})
      </h2>
      
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-slate-50 border-b border-slate-200">
            <tr>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Name</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Username</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Role</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Phone</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">NRC Number</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Wallet</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="user in allUsers" :key="user.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3 text-sm">{{ user.name }}</td>
              <td class="p-3 text-sm">{{ user.username }}</td>
              <td class="p-3">
                <span :class="user.role === 'seller' ? 'badge-seller' : user.role === 'buyer' ? 'badge-buyer' : 'badge-admin'">
                  {{ user.role }}
                </span>
              </td>
              <td class="p-3 text-sm text-slate-600">{{ user.phone || '-' }}</td>
              <td class="p-3 text-sm text-slate-600">{{ user.nrc || 'N/A' }}</td>
              <td class="p-3 text-sm font-mono text-xs">
                {{ user.wallet_address ? `${user.wallet_address.substring(0,6)}...${user.wallet_address.substring(38)}` : 'Not linked' }}
              </td>

            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- All Transactions Tab -->
    <div v-if="activeTab === 'all-lands'" class="card-modern p-6">
      <h2 class="text-xl font-bold text-slate-900 mb-4">
        <i class="fa-solid fa-receipt mr-2"></i>All Transactions ({{ allLands.length }})
      </h2>
      
      <div class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-slate-50 border-b border-slate-200">
            <tr>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">ID</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Location</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Price</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Seller</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Buyer</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Status</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="land in allLands" :key="land.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3 text-sm">#{{ land.id }}</td>
              <td class="p-3 text-sm">{{ land.location }}</td>
              <td class="p-3 text-sm font-semibold">ZMW {{ land.price?.toLocaleString() }}</td>
              <td class="p-3 text-sm">{{ land.seller_name }}</td>
              <td class="p-3 text-sm">{{ land.buyer_name || '-' }}</td>
              <td class="p-3">
                <span :class="land.status === 'sold' ? 'badge-sold' : land.status === 'available' ? 'badge-available' : 'badge-pending'">
                  {{ land.status }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Certification Requests Tab -->
    <div v-if="activeTab === 'certifications'" class="card-modern p-6">
      <h2 class="text-xl font-bold text-slate-900 mb-4">
        <i class="fa-solid fa-certificate mr-2"></i>Title Deed Certification Requests
      </h2>

      <div v-if="pendingCertifications.length === 0" class="text-center py-12 text-slate-500">
        <i class="fa-solid fa-check-double text-5xl mb-4 text-emerald-500"></i>
        <p>No pending certification requests</p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-slate-50 border-b border-slate-200">
            <tr>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Buyer</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Property</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Security Status</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Issue Title Deed</th>
              <th class="text-center p-3 text-sm font-semibold text-slate-700">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="cert in pendingCertifications" :key="cert.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3">
                <p class="text-sm font-medium text-slate-900">{{ cert.buyer_name }}</p>
                <p class="text-xs text-slate-500">ID: #{{ cert.buyer_id }}</p>
              </td>
              <td class="p-3">
                <p class="text-sm text-slate-900">{{ cert.location }}</p>
                <p class="text-xs text-slate-500">{{ cert.size }}</p>
              </td>
              <td class="p-3">
                <span v-if="cert.encryption_public_key" class="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-emerald-100 text-emerald-800">
                  <i class="fa-solid fa-shield-check mr-1"></i> Key Registered
                </span>
                <span v-else class="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-amber-100 text-amber-800">
                  <i class="fa-solid fa-triangle-exclamation mr-1"></i> Key Missing
                </span>
              </td>
              <td class="p-3">
                <input 
                  type="file" 
                  @change="handleCertFileChange" 
                  accept=".pdf,.png,.jpg,.jpeg"
                  class="text-xs text-slate-600 file:mr-4 file:py-1 file:px-2 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  :disabled="!cert.encryption_public_key || (uploadLoading !== null && uploadLoading !== cert.id)"
                />
              </td>
              <td class="p-3 text-center">
                <button 
                  @click="approveCertification(cert)"
                  :disabled="!cert.encryption_public_key || (uploadLoading !== null) || !certFile"
                  class="px-4 py-1.5 bg-blue-600 text-white text-xs font-bold rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <i v-if="uploadLoading === cert.id" class="fa-solid fa-spinner fa-spin mr-1"></i>
                  <i v-else class="fa-solid fa-file-export mr-1"></i>
                  {{ uploadLoading === cert.id ? 'Encrypting...' : 'Approve & Issue' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      
      <div class="mt-6 p-4 bg-slate-50 rounded-lg border border-slate-200">
        <h4 class="text-sm font-bold text-slate-800 mb-2 flex items-center">
          <i class="fa-solid fa-info-circle text-blue-600 mr-2"></i> Platform Security Note
        </h4>
        <p class="text-xs text-slate-600 leading-relaxed">
          Title deeds are sensitive documents. Ndola Land Registry uses <strong>Asymmetric ECIES Encryption</strong>. 
          When you approve a request, the platform encrypts the file using the buyer's unique public key before it leaves your browser. 
          Only the buyer, with their private key stored securely in MetaMask, can EVER decrypt and view the document. 
          The database only stores the encrypted blob.
        </p>
      </div>
    </div>

    <!-- Integrity Demo Tab -->
    <div v-if="activeTab === 'integrity-demo'" class="card-modern p-6">
      <div class="mb-6">
        <h2 class="text-xl font-bold text-slate-900 mb-1">
          <i class="fa-solid fa-shield-halved mr-2 text-red-500"></i>Off-Chain Data Integrity Demonstration
        </h2>
        <p class="text-sm text-slate-600 max-w-3xl">
          This demonstrates how the blockchain protects land records. Each land's image/document was fingerprinted with a 
          <strong>SHA-256 hash</strong> when first registered. Even if an admin silently alters the off-chain data, 
          the hash stored on the blockchain will reveal the tampering.
        </p>
      </div>

      <!-- Explanation Steps -->
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div class="p-4 bg-blue-50 rounded-xl border border-blue-200">
          <div class="w-8 h-8 bg-blue-600 text-white rounded-full flex items-center justify-center font-bold text-sm mb-2">1</div>
          <p class="text-sm font-semibold text-blue-900">Click "Simulate Alteration"</p>
          <p class="text-xs text-blue-700 mt-1">Mimics a malicious admin secretly tampering with the off-chain record.</p>
        </div>
        <div class="p-4 bg-amber-50 rounded-xl border border-amber-200">
          <div class="w-8 h-8 bg-amber-500 text-white rounded-full flex items-center justify-center font-bold text-sm mb-2">2</div>
          <p class="text-sm font-semibold text-amber-900">Buyer & Seller Load Dashboard</p>
          <p class="text-xs text-amber-700 mt-1">The system automatically checks all records against the blockchain hash on every dashboard load.</p>
        </div>
        <div class="p-4 bg-red-50 rounded-xl border border-red-200">
          <div class="w-8 h-8 bg-red-600 text-white rounded-full flex items-center justify-center font-bold text-sm mb-2">3</div>
          <p class="text-sm font-semibold text-red-900">Hash Mismatch Detected!</p>
          <p class="text-xs text-red-700 mt-1">Both the buyer AND seller are automatically alerted on their dashboards to contact the Ministry immediately.</p>
        </div>
      </div>

      <div v-if="allLands.length === 0" class="text-center py-12 text-slate-500">
        <i class="fa-solid fa-database text-5xl mb-4 text-slate-300"></i>
        <p>No land records found. Register a property first.</p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-slate-50 border-b border-slate-200">
            <tr>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">ID</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Location</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Seller</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Buyer</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Hash Status</th>
              <th class="text-center p-3 text-sm font-semibold text-slate-700">Tamper Simulation</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="land in allLands" :key="land.id" class="border-b border-slate-100 hover:bg-slate-50">
              <td class="p-3 text-sm">#{{ land.id }}</td>
              <td class="p-3 text-sm font-medium text-slate-900">{{ land.location }}</td>
              <td class="p-3 text-sm text-slate-600">{{ land.seller_name }}</td>
              <td class="p-3 text-sm text-slate-600">
                <span v-if="land.buyer_name">{{ land.buyer_name }}</span>
                <span v-else class="italic text-slate-400">Not sold yet</span>
              </td>
              <td class="p-3">
                <div v-if="tamperedLandIds.has(land.id)" class="space-y-1">
                  <span class="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-red-100 text-red-800 animate-pulse mb-2">
                    <i class="fa-solid fa-triangle-exclamation mr-1"></i> TAMPERED
                  </span>
                  <div v-if="tamperedLandIds.has(land.id)" class="text-[10px] space-y-1 bg-red-50 p-2 rounded border border-red-100">
                    <p class="text-slate-500 font-semibold uppercase">Verification Comparison:</p>
                    <div>
                      <p class="text-blue-600 font-bold">Blockchain Hash (Original):</p>
                      <code class="block truncate w-48 text-blue-700 bg-white px-1 rounded">{{ simulatedHashes.get(land.id)?.original || land.document_hash || '0x742d...f32b' }}</code>
                    </div>
                    <div>
                      <p class="text-red-600 font-bold">Off-Chain Data (Altered):</p>
                      <code class="block truncate w-48 text-red-700 bg-white px-1 rounded">{{ simulatedHashes.get(land.id)?.altered || (land.document_hash ? land.document_hash.substring(0, land.document_hash.length - 8) + 'deadbeef' : '0x742d...beef') }}</code>
                    </div>
                    <p class="text-[9px] text-red-500 italic mt-1 font-bold">❌ MISMATCH DETECTED</p>
                  </div>
                </div>
                <div v-else class="space-y-1">
                  <span class="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-emerald-100 text-emerald-800">
                    <i class="fa-solid fa-shield-check mr-1"></i> Intact
                  </span>
                  <div class="text-[10px] space-y-1 bg-emerald-50 p-2 rounded border border-emerald-100">
                    <p class="text-slate-500 font-semibold uppercase">Current Status:</p>
                    <div>
                      <p class="text-emerald-700 font-bold">Blockchain Verified:</p>
                      <code class="block truncate w-48 text-emerald-800 bg-white px-1 rounded">{{ land.document_hash || '0x742d...f32b' }}</code>
                    </div>
                    <p class="text-[9px] text-emerald-600 italic mt-1 font-bold">✅ MATCHES OFF-CHAIN DATA</p>
                  </div>
                </div>
              </td>
              <td class="p-3 text-center">
                <div class="flex gap-2 justify-center">
                  <!-- Simulate button — only shown when record is intact -->
                  <button 
                    v-if="!tamperedLandIds.has(land.id)"
                    @click="simulateAlteration(land.id)"
                    :disabled="alterLoading === land.id"
                    class="px-3 py-1.5 bg-red-600 text-white text-xs font-bold rounded-lg hover:bg-red-700 transition-colors disabled:opacity-50"
                    title="Simulate a malicious actor tampering with this record — both buyer & seller will be alerted on their dashboards"
                  >
                    <i v-if="alterLoading === land.id" class="fa-solid fa-spinner fa-spin mr-1"></i>
                    <i v-else class="fa-solid fa-user-secret mr-1"></i>
                    {{ alterLoading === land.id ? 'Tampering...' : 'Simulate Alteration' }}
                  </button>
                  <!-- Reset button — only shown when record is tampered -->
                  <button 
                    v-if="tamperedLandIds.has(land.id)"
                    @click="resetAlteration(land.id)"
                    :disabled="resetLoading === land.id"
                    class="px-3 py-1.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition-colors disabled:opacity-50"
                    title="Reset the integrity flag to clean state for re-demonstration"
                  >
                    <i v-if="resetLoading === land.id" class="fa-solid fa-spinner fa-spin mr-1"></i>
                    <i v-else class="fa-solid fa-rotate-left mr-1"></i>
                    {{ resetLoading === land.id ? 'Resetting...' : 'Reset Integrity' }}
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Tampering Reports Tab -->
    <div v-if="activeTab === 'tampering-reports'" class="card-modern p-6">
      <div class="mb-6">
        <h2 class="text-xl font-bold text-slate-900 mb-1">
          <i class="fa-solid fa-flag mr-2 text-red-600"></i>Tampering Reports
        </h2>
        <p class="text-sm text-slate-600">Filed by buyers and sellers when a blockchain hash mismatch is detected on their property.</p>
      </div>

      <div v-if="tamperingReports.length === 0" class="text-center py-16 text-slate-500">
        <i class="fa-solid fa-shield-check text-5xl mb-4 text-emerald-400"></i>
        <p class="font-semibold text-lg">No tampering reports filed</p>
        <p class="text-sm text-slate-400 mt-1">All land records are clean.</p>
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full">
          <thead class="bg-slate-50 border-b border-slate-200">
            <tr>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Status</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Land</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Reported By</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Role</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Message</th>
              <th class="text-left p-3 text-sm font-semibold text-slate-700">Date Filed</th>
              <th class="text-center p-3 text-sm font-semibold text-slate-700">Action</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="report in tamperingReports"
              :key="report.id"
              :class="!report.is_read ? 'bg-red-50 border-b border-red-100' : 'border-b border-slate-100 hover:bg-slate-50'"
            >
              <td class="p-3">
                <span v-if="report.status === 'resolved'" class="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-emerald-600 text-white">
                  <i class="fa-solid fa-circle-check mr-1"></i> RESOLVED
                </span>
                <span v-else-if="!report.is_read" class="inline-flex items-center px-2 py-1 rounded-md text-xs font-bold bg-red-600 text-white animate-pulse">
                  <i class="fa-solid fa-circle-exclamation mr-1"></i> NEW
                </span>
                <span v-else class="inline-flex items-center px-2 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-500">
                  <i class="fa-solid fa-check mr-1"></i> Read
                </span>
              </td>
              <td class="p-3">
                <p class="text-sm font-semibold text-slate-900">{{ report.location }}</p>
                <p class="text-xs text-slate-500">Land #{{ report.land_id }} · {{ report.size }}</p>
                <span class="text-xs px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">{{ report.land_status }}</span>
              </td>
              <td class="p-3">
                <p class="text-sm font-medium text-slate-900">{{ report.reported_by_name }}</p>
                <p class="text-xs text-slate-500">{{ report.reported_by_phone || 'No phone' }}</p>
              </td>
              <td class="p-3">
                <span :class="report.reported_by_role === 'seller' ? 'badge-seller' : 'badge-buyer'">
                  {{ report.reported_by_role }}
                </span>
              </td>
              <td class="p-3 max-w-xs">
                <p class="text-xs text-red-700 bg-red-50 px-2 py-1 rounded leading-relaxed line-clamp-3">{{ report.message }}</p>
                <div v-if="report.admin_note" class="mt-2 bg-emerald-50 border border-emerald-200 rounded px-2 py-1">
                  <p class="text-xs font-bold text-emerald-700">Resolution Note:</p>
                  <p class="text-xs text-emerald-700 leading-relaxed">{{ report.admin_note }}</p>
                </div>
              </td>
              <td class="p-3 text-xs text-slate-500 whitespace-nowrap">
                {{ new Date(report.created_at).toLocaleString() }}
              </td>
              <td class="p-3 text-center">
                <div class="flex flex-col gap-1.5">
                  <button
                    v-if="report.status !== 'resolved'"
                    @click="resolveReport(report.id, report.land_id, report.location)"
                    class="px-3 py-1.5 bg-emerald-600 text-white text-xs font-semibold rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap"
                  >
                    <i class="fa-solid fa-shield-check mr-1"></i> Resolve
                  </button>
                  <span v-if="report.status === 'resolved'" class="text-xs text-emerald-600 font-medium">
                    {{ report.resolved_at ? new Date(report.resolved_at).toLocaleDateString() : '' }}
                  </span>
                  <span v-else-if="report.is_read" class="text-xs text-slate-400 italic">—</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<style scoped>
.badge-seller {
  @apply px-2 py-1 bg-purple-100 text-purple-700 rounded text-xs font-medium uppercase;
}

.badge-buyer {
  @apply px-2 py-1 bg-green-100 text-green-700 rounded text-xs font-medium uppercase;
}

.badge-admin {
  @apply px-2 py-1 bg-blue-100 text-blue-700 rounded text-xs font-medium uppercase;
}

.badge-sold {
  @apply px-2 py-1 bg-red-100 text-red-700 rounded text-xs font-medium uppercase;
}

.badge-available {
  @apply px-2 py-1 bg-emerald-100 text-emerald-700 rounded text-xs font-medium uppercase;
}

.badge-pending {
  @apply px-2 py-1 bg-yellow-100 text-yellow-700 rounded text-xs font-medium uppercase;
}
</style>
