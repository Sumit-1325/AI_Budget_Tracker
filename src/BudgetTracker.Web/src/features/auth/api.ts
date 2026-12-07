import { apiClient } from '../../api';
import type { AuthResponse, LoginCredentials, RegisterData, UserInfo } from './types';

// In-memory session state
let currentUser: UserInfo | null = null;

function extractAuthErrorMessage(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: any } })?.response?.data;
  if (!data) return fallback;
  if (typeof data === 'string') return data;

  if (data.errors && typeof data.errors === 'object') {
    const messages = Object.values(data.errors)
      .flat()
      .filter((msg): msg is string => typeof msg === 'string');
    if (messages.length > 0) return messages.join(' ');
  }

  return data.message || data.detail || data.title || fallback;
}

export const authApi = {
  async login(credentials: LoginCredentials): Promise<AuthResponse> {
    try {
      const response = await apiClient.post('/users/login?useCookies=true', credentials);
      if (response.status !== 200) {
        return { success: false, message: response.data?.message || 'Failed to login' };
      }

      currentUser = response.data;
      return { success: true };
    } catch (error: unknown) {
      return { success: false, message: extractAuthErrorMessage(error, 'Failed to login') };
    }
  },

  async register(data: RegisterData): Promise<AuthResponse> {
    try {
      const response = await apiClient.post('/users/register', data);
      return { success: response.status === 200, message: response.data?.message };
    } catch (error: unknown) {
      return { success: false, message: extractAuthErrorMessage(error, 'Failed to register') };
    }
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/users/logout');
      currentUser = null;
    } catch {
      currentUser = null;
    }
  },

  async isAuthenticated(): Promise<boolean> {
    try {
      if (currentUser) return true;
      const response = await apiClient.get<UserInfo>('/users/me');
      currentUser = response.status === 200 ? response.data : null;
      return response.status === 200;
    } catch {
      currentUser = null;
      return false;
    }
  },

  getCurrentUser(): UserInfo | null {
    return currentUser;
  }
};