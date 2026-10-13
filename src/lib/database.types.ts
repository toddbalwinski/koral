// Generated-format types for supabase/migrations. Regenerate from the live schema with:
//   npx supabase gen types typescript --project-id <project-id> > src/lib/database.types.ts
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      class_members: {
        Row: {
          class_id: string
          joined_at: string
          student_id: string
        }
        Insert: {
          class_id: string
          joined_at?: string
          student_id: string
        }
        Update: {
          class_id?: string
          joined_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'class_members_class_id_fkey'
            columns: ['class_id']
            isOneToOne: false
            referencedRelation: 'classes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'class_members_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      classes: {
        Row: {
          created_at: string
          grade_level: number
          id: string
          join_code: string
          name: string
          teacher_id: string
        }
        Insert: {
          created_at?: string
          grade_level: number
          id?: string
          join_code?: string
          name: string
          teacher_id?: string
        }
        Update: {
          created_at?: string
          grade_level?: number
          id?: string
          join_code?: string
          name?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'classes_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      game_content: {
        Row: {
          created_at: string
          id: string
          question_set: Json
          teacher_id: string
          title: string
          worksheet_id: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          question_set: Json
          teacher_id?: string
          title: string
          worksheet_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          question_set?: Json
          teacher_id?: string
          title?: string
          worksheet_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'game_content_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'game_content_worksheet_id_fkey'
            columns: ['worksheet_id']
            isOneToOne: false
            referencedRelation: 'worksheets'
            referencedColumns: ['id']
          },
        ]
      }
      game_instances: {
        Row: {
          class_id: string
          content_id: string
          created_at: string
          id: string
          template: Database['public']['Enums']['game_template']
          title: string
        }
        Insert: {
          class_id: string
          content_id: string
          created_at?: string
          id?: string
          template: Database['public']['Enums']['game_template']
          title: string
        }
        Update: {
          class_id?: string
          content_id?: string
          created_at?: string
          id?: string
          template?: Database['public']['Enums']['game_template']
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'game_instances_class_id_fkey'
            columns: ['class_id']
            isOneToOne: false
            referencedRelation: 'classes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'game_instances_content_id_fkey'
            columns: ['content_id']
            isOneToOne: false
            referencedRelation: 'game_content'
            referencedColumns: ['id']
          },
        ]
      }
      play_sessions: {
        Row: {
          completed_at: string
          game_instance_id: string
          id: string
          score: number
          started_at: string
          student_id: string
          total: number
        }
        Insert: {
          completed_at?: string
          game_instance_id: string
          id?: string
          score: number
          started_at: string
          student_id?: string
          total: number
        }
        Update: {
          completed_at?: string
          game_instance_id?: string
          id?: string
          score?: number
          started_at?: string
          student_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: 'play_sessions_game_instance_id_fkey'
            columns: ['game_instance_id']
            isOneToOne: false
            referencedRelation: 'game_instances'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'play_sessions_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          id: string
          role: Database['public']['Enums']['user_role'] | null
        }
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          role?: Database['public']['Enums']['user_role'] | null
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          role?: Database['public']['Enums']['user_role'] | null
        }
        Relationships: []
      }
      worksheets: {
        Row: {
          created_at: string
          id: string
          storage_path: string | null
          teacher_id: string
          title: string
        }
        Insert: {
          created_at?: string
          id?: string
          storage_path?: string | null
          teacher_id?: string
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          storage_path?: string | null
          teacher_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: 'worksheets_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      generate_join_code: { Args: never; Returns: string }
      in_class: { Args: { target_class: string }; Returns: boolean }
      is_my_student: { Args: { target_student: string }; Returns: boolean }
      is_teacher: { Args: never; Returns: boolean }
      join_class: {
        Args: { code: string }
        Returns: {
          created_at: string
          grade_level: number
          id: string
          join_code: string
          name: string
          teacher_id: string
        }
      }
      set_my_role: {
        Args: { new_role: Database['public']['Enums']['user_role'] }
        Returns: {
          created_at: string
          display_name: string
          id: string
          role: Database['public']['Enums']['user_role'] | null
        }
      }
      teaches_class: { Args: { target_class: string }; Returns: boolean }
    }
    Enums: {
      game_template: 'target-shoot'
      user_role: 'teacher' | 'student'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DefaultSchema = Database['public']

export type Tables<T extends keyof DefaultSchema['Tables']> = DefaultSchema['Tables'][T]['Row']
export type TablesInsert<T extends keyof DefaultSchema['Tables']> = DefaultSchema['Tables'][T]['Insert']
export type TablesUpdate<T extends keyof DefaultSchema['Tables']> = DefaultSchema['Tables'][T]['Update']
export type Enums<T extends keyof DefaultSchema['Enums']> = DefaultSchema['Enums'][T]

export const Constants = {
  public: {
    Enums: {
      game_template: ['target-shoot'],
      user_role: ['teacher', 'student'],
    },
  },
} as const
