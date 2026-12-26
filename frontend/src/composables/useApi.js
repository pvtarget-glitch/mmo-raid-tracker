import { ref } from 'vue'
import axios from 'axios'
import { useAuthStore } from '../stores/authStore'

const apiClient = axios.create({
	baseURL: '/api',
	timeout: 15000,
	withCredentials: true,
	headers: { 'Content-Type': 'application/json' },
})

let interceptorsSetup = false

function setupInterceptors(router) {
	if (interceptorsSetup) return
	interceptorsSetup = true


	apiClient.interceptors.response.use(
		response => response,
		error => {
			if (error.response?.status === 401) {
				const authStore = useAuthStore()
				const protectedPage = authStore.isLoggedIn || router.currentRoute.value.meta.auth
				authStore.clear()
				if (protectedPage) router.replace({ name: 'login' })
			}
			return Promise.reject(error)
		},
	)
}

export { setupInterceptors }

export function useApi() {
	const loading = ref(false)
	const error = ref(null)

	async function request(method, url, data = null) {
		loading.value = true
		error.value = null
		try {
			const config = { method, url }
            if(data instanceof FormData)config.headers={"Content-Type":undefined}
			// Для DELETE не передаём тело, чтобы избежать 400 Bad Request
			if (method !== 'DELETE' && data !== null) {
				config.data = data
			}
			const response = await apiClient(config)
			return response.data
		} catch (err) {
			error.value = err.response?.data?.message || err.message
			throw err
		} finally {
			loading.value = false
		}
	}

	const get = url => request('GET', url)
	const post = (url, data) => request('POST', url, data)
	const put = (url, data) => request('PUT', url, data)
	const del = url => request('DELETE', url, null)

	return { loading, error, get, post, put, del }
}
