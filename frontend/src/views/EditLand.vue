<script setup lang="ts">
import { ref, onMounted } from 'vue';
import axios from 'axios';
import { useRouter, useRoute } from 'vue-router';

const form = ref({
  location: '',
  price: '',
  size: '',
  description: '',
  image_url: ''
});
const user = JSON.parse(localStorage.getItem('user') || '{}');
const router = useRouter();
const route = useRoute();
const loading = ref(false);
const imagePreview = ref('');
const landId = route.params.id;

const handleImageInput = (event: Event) => {
  const target = event.target as HTMLInputElement;
  const url = target.value;
  form.value.image_url = url;
  imagePreview.value = url;
};

const fetchLand = async () => {
  try {
    const response = await axios.get(`http://localhost:3000/api/lands/${landId}`);
    const land = response.data.land;
    form.value = {
      location: land.location,
      price: land.price,
      size: land.size,
      description: land.description || '',
      image_url: land.image_url || ''
    };
    imagePreview.value = land.image_url || '';
  } catch (error) {
    alert('Failed to load property details');
    router.push('/dashboard');
  }
};

const updateLand = async () => {
  loading.value = true;
  try {
    await axios.put(`http://localhost:3000/api/lands/${landId}`, {
      ...form.value,
      seller_id: user.id
    });
    alert('Property updated successfully!');
    router.push('/dashboard');
  } catch (error: any) {
    alert(error.response?.data?.error || 'Failed to update property');
  } finally {
    loading.value = false;
  }
};

onMounted(fetchLand);
</script>

<template>
  <div class="max-w-3xl mx-auto px-6 py-8">
    <div class="card-modern p-8">
      <div class="mb-6">
        <h2 class="text-2xl font-bold text-slate-900 mb-2">
          <i class="fa-solid fa-edit mr-2 text-blue-600"></i>
          Edit Property
        </h2>
        <p class="text-slate-600">Update your property details</p>
      </div>

      <form @submit.prevent="updateLand" class="space-y-6">
        <!-- Location -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-location-dot mr-2 text-slate-500"></i>Location
          </label>
          <input 
            v-model="form.location" 
            type="text" 
            class="input-modern" 
            placeholder="e.g., Plot 123, Ndola Central"
            required 
          />
        </div>

        <!-- Size -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-ruler-combined mr-2 text-slate-500"></i>Size
          </label>
          <input 
            v-model="form.size" 
            type="text" 
            class="input-modern" 
            placeholder="e.g., 50x50m or 2500 sqm"
            required 
          />
        </div>

        <!-- Price -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-tag mr-2 text-slate-500"></i>Price (ZMW)
          </label>
          <input 
            v-model="form.price" 
            type="number" 
            class="input-modern" 
            placeholder="e.g., 150000"
            required 
          />
        </div>

        <!-- Description -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-align-left mr-2 text-slate-500"></i>Description
          </label>
          <textarea 
            v-model="form.description" 
            class="input-modern min-h-[120px] resize-none" 
            placeholder="Describe the property, its features, nearby amenities, etc."
            required
          ></textarea>
        </div>

        <!-- Image URL -->
        <div>
          <label class="block text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-image mr-2 text-slate-500"></i>Property Image URL
          </label>
          <input 
            v-model="form.image_url" 
            @input="handleImageInput"
            type="url" 
            class="input-modern" 
            placeholder="https://example.com/property-image.jpg"
            required 
          />
          <p class="text-xs text-slate-500 mt-1">
            <i class="fa-solid fa-info-circle mr-1"></i>
            Enter a <strong>direct image URL</strong> (must end with .jpg, .png, .webp, etc.)
          </p>
          <p class="text-xs text-blue-600 mt-1">
            💡 Tip: Use free image hosting like <a href="https://imgur.com" target="_blank" class="underline">Imgur</a> or 
            <a href="https://imgbb.com" target="_blank" class="underline">ImgBB</a>
          </p>
        </div>

        <!-- Image Preview -->
        <div v-if="imagePreview" class="border-2 border-dashed border-slate-300 rounded-lg p-4">
          <p class="text-sm font-semibold text-slate-700 mb-2">
            <i class="fa-solid fa-eye mr-2"></i>Image Preview
          </p>
          <img 
            :src="imagePreview" 
            alt="Property preview" 
            class="w-full h-64 object-cover rounded-lg"
            @error="imagePreview = ''"
          />
        </div>

        <!-- Submit Button -->
        <div class="flex gap-4 pt-4">
          <button 
            type="submit" 
            class="btn-primary flex-1"
            :disabled="loading"
          >
            <i class="fa-solid fa-save mr-2"></i>
            {{ loading ? 'Updating...' : 'Update Property' }}
          </button>
          <button 
            type="button" 
            @click="router.push('/dashboard')" 
            class="btn-secondary"
          >
            <i class="fa-solid fa-times mr-2"></i>Cancel
          </button>
        </div>
      </form>
    </div>
  </div>
</template>
