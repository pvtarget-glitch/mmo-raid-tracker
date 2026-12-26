import { defineStore } from 'pinia'
import { ref } from 'vue'

export const useToastStore = defineStore('toast', () => {
	const message = ref('')
	const isError = ref(false)
	let timeout = null

	function show(msg, error = false) {
		message.value = msg
		isError.value = error===true||error==='error'
		clearTimeout(timeout)
		timeout = setTimeout(() => {
			message.value = ''
		}, 3500)
	}

	return { message, isError, show }
})
