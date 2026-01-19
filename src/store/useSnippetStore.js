import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useSnippetStore = create(
    persist(
        (set) => ({
            snippets: [],
            addSnippet: (snippet) => set((state) => ({
                snippets: [
                    ...state.snippets,
                    { ...snippet, id: crypto.randomUUID(), timestamp: Date.now() }
                ]
            })),
            removeSnippet: (id) => set((state) => ({
                snippets: state.snippets.filter(s => s.id !== id)
            })),
            clearSnippets: () => set({ snippets: [] })
        }),
        {
            name: 'en8blor-snippets',
            // Default storage is localStorage
        }
    )
)
