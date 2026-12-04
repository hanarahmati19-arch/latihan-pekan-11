const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8000/api').replace(/\/$/, '');
const TOKEN_KEY = 'blog_sanctum_token';

export class ApiError extends Error {
    constructor(message, errors = {}, status = 0) {
        super(message);
        this.name = 'ApiError';
        this.errors = errors;
        this.status = status;
    }
}

async function request(path, options = {}) {
    const headers = new Headers(options.headers || {});
    headers.set('Accept', 'application/json');

    const token = localStorage.getItem(TOKEN_KEY);
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    if (options.body && !(options.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
    }

    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers,
    });
    const responseText = await response.text();
    let data = {};

    if (responseText) {
        try {
            data = JSON.parse(responseText);
        } catch {
            if (response.ok) {
                throw new Error('Server mengirim respons yang tidak dapat dibaca.');
            }
        }
    }

    if (!response.ok) {
        throw new ApiError(
            data.message || `Permintaan gagal (HTTP ${response.status}).`,
            data.errors || {},
            response.status,
        );
    }

    return data;
}

export const api = {
    login(email, password) {
        return request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
    },

    register(name, email, password) {
        return request('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ name, email, password }),
        });
    },

    me() {
        return request('/auth/me');
    },

    logout() {
        return request('/auth/logout', { method: 'POST' });
    },

    getPosts() {
        return request('/posts');
    },

    savePost(postId, { title, content, file, removeFile }) {
        const body = new FormData();
        body.append('title', title);
        body.append('content', content);

        if (file) {
            body.append('file', file);
        }

        if (postId) {
            body.append('_method', 'PATCH');
            if (removeFile) {
                body.append('remove_file', '1');
            }
        }

        return request(postId ? `/posts/${postId}` : '/posts', {
            method: 'POST',
            body,
        });
    },

    deletePost(postId) {
        return request(`/posts/${postId}`, { method: 'DELETE' });
    },
};

export function saveToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
    localStorage.removeItem(TOKEN_KEY);
}
