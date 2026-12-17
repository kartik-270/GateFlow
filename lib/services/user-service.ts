import type { User } from "@/lib/workflow/types";
import { userRepository } from "@/lib/store/memory-store";

export function listUsers(): User[] {
  return userRepository.findAll();
}

export function getUserById(id: string): User | null {
  return userRepository.findById(id);
}
