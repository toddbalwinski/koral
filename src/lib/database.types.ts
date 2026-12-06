// Generated-format types for supabase/migrations. Regenerate from the live schema with:
//   npx supabase gen types typescript --project-id <project-id> > src/lib/database.types.ts
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      client_errors: {
        Row: {
          created_at: string
          id: number
          message: string
          stack: string | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          created_at?: string
          id?: never
          message: string
          stack?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: never
          message?: string
          stack?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      coin_ledger: {
        Row: {
          amount: number
          cosmetic_id: string | null
          created_at: string
          game_id: string | null
          id: string
          question_id: string | null
          reason: Database['public']['Enums']['coin_reason']
          reef_catalog_id: string | null
          reef_item_id: string | null
          session_id: string | null
          star_level: number | null
          student_id: string
        }
        Insert: {
          amount: number
          cosmetic_id?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          question_id?: string | null
          reason: Database['public']['Enums']['coin_reason']
          session_id?: string | null
          star_level?: number | null
          student_id: string
        }
        Update: {
          amount?: number
          cosmetic_id?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          question_id?: string | null
          reason?: Database['public']['Enums']['coin_reason']
          session_id?: string | null
          star_level?: number | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'coin_ledger_game_id_fkey'
            columns: ['game_id']
            isOneToOne: false
            referencedRelation: 'game_instances'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'coin_ledger_session_id_fkey'
            columns: ['session_id']
            isOneToOne: false
            referencedRelation: 'play_sessions'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'coin_ledger_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      class_members: {
        Row: {
          class_id: string
          extra_time: number
          fewer_choices: boolean
          joined_at: string
          read_aloud: boolean
          student_id: string
        }
        Insert: {
          class_id: string
          extra_time?: number
          fewer_choices?: boolean
          joined_at?: string
          read_aloud?: boolean
          student_id: string
        }
        Update: {
          class_id?: string
          extra_time?: number
          fewer_choices?: boolean
          joined_at?: string
          read_aloud?: boolean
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
          leaderboard_enabled: boolean
          name: string
          join_locked: boolean
          reef_enabled: boolean
          reef_goal_by: string | null
          reef_goal_reward: string | null
          reef_goal_stars: number | null
          reef_name_tags: boolean
          reef_paused: boolean
          reef_unlocked: number
          rewards_enabled: boolean
          teacher_id: string
        }
        Insert: {
          created_at?: string
          grade_level: number
          id?: string
          join_code?: string
          leaderboard_enabled?: boolean
          name: string
          join_locked?: boolean
          reef_enabled?: boolean
          reef_goal_by?: string | null
          reef_goal_reward?: string | null
          reef_goal_stars?: number | null
          reef_name_tags?: boolean
          reef_paused?: boolean
          reef_unlocked?: number
          rewards_enabled?: boolean
          teacher_id?: string
        }
        Update: {
          created_at?: string
          grade_level?: number
          id?: string
          join_code?: string
          leaderboard_enabled?: boolean
          join_locked?: boolean
          name?: string
          reef_enabled?: boolean
          reef_goal_by?: string | null
          reef_goal_reward?: string | null
          reef_goal_stars?: number | null
          reef_name_tags?: boolean
          reef_paused?: boolean
          reef_unlocked?: number
          rewards_enabled?: boolean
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
      cosmetic_items: {
        Row: {
          id: string
          name: string
          price: number
          slot: string
        }
        Insert: {
          id: string
          name: string
          price: number
          slot: string
        }
        Update: {
          id?: string
          name?: string
          price?: number
          slot?: string
        }
        Relationships: []
      }
      game_content: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          question_set: Json
          teacher_id: string
          title: string
          worksheet_id: string | null
        }
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          question_set: Json
          teacher_id?: string
          title: string
          worksheet_id?: string | null
        }
        Update: {
          archived_at?: string | null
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
          due_at: string | null
          endless: boolean
          endless_star_rounds: number
          goal_finish_percent: number
          goal_percent: number | null
          id: string
          lives: number | null
          reveal_answers: boolean
          shuffle_choices: boolean
          shuffle_questions: boolean
          speed_bonus: boolean
          student_ids: string[] | null
          template: Database['public']['Enums']['game_template']
          time_limit_seconds: number | null
          title: string
        }
        Insert: {
          class_id: string
          content_id: string
          created_at?: string
          due_at?: string | null
          endless?: boolean
          endless_star_rounds?: number
          goal_finish_percent?: number
          goal_percent?: number | null
          id?: string
          lives?: number | null
          reveal_answers?: boolean
          shuffle_choices?: boolean
          shuffle_questions?: boolean
          speed_bonus?: boolean
          student_ids?: string[] | null
          template: Database['public']['Enums']['game_template']
          time_limit_seconds?: number | null
          title: string
        }
        Update: {
          class_id?: string
          content_id?: string
          created_at?: string
          due_at?: string | null
          endless?: boolean
          endless_star_rounds?: number
          goal_finish_percent?: number
          goal_percent?: number | null
          id?: string
          lives?: number | null
          reveal_answers?: boolean
          shuffle_choices?: boolean
          shuffle_questions?: boolean
          speed_bonus?: boolean
          student_ids?: string[] | null
          template?: Database['public']['Enums']['game_template']
          time_limit_seconds?: number | null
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
      join_attempts: {
        Row: { student_id: string; tried_at: string }
        Insert: { student_id: string; tried_at?: string }
        Update: { student_id?: string; tried_at?: string }
        Relationships: []
      }
      play_answers: {
        Row: {
          answer_text: string | null
          answered_at: string
          chosen_index: number | null
          chosen_indexes: number[] | null
          elapsed_ms: number | null
          answer_list: string[] | null
          is_correct: boolean
          points: number
          question_id: string
          round: number
          session_id: string
          speed_points: number | null
          streak_points: number | null
        }
        Insert: {
          answer_text?: string | null
          answered_at?: string
          chosen_index?: number | null
          chosen_indexes?: number[] | null
          elapsed_ms?: number | null
          answer_list?: string[] | null
          is_correct: boolean
          points?: number
          question_id: string
          round?: number
          session_id: string
          speed_points?: number | null
          streak_points?: number | null
        }
        Update: {
          answer_text?: string | null
          answered_at?: string
          chosen_index?: number | null
          chosen_indexes?: number[] | null
          elapsed_ms?: number | null
          answer_list?: string[] | null
          is_correct?: boolean
          points?: number
          question_id?: string
          round?: number
          session_id?: string
          speed_points?: number | null
          streak_points?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'play_answers_session_id_fkey'
            columns: ['session_id']
            isOneToOne: false
            referencedRelation: 'play_sessions'
            referencedColumns: ['id']
          },
        ]
      }
      play_sessions: {
        Row: {
          completed_at: string | null
          content_id: string | null
          game_instance_id: string
          id: string
          points: number | null
          practice_ids: string[] | null
          score: number | null
          stars: number | null
          started_at: string
          student_id: string
          total: number
        }
        Insert: {
          completed_at?: string | null
          content_id?: string | null
          game_instance_id: string
          id?: string
          points?: number | null
          practice_ids?: string[] | null
          score?: number | null
          stars?: number | null
          started_at?: string
          student_id?: string
          total: number
        }
        Update: {
          completed_at?: string | null
          content_id?: string | null
          game_instance_id?: string
          id?: string
          points?: number | null
          practice_ids?: string[] | null
          score?: number | null
          stars?: number | null
          started_at?: string
          student_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: 'play_sessions_content_id_fkey'
            columns: ['content_id']
            isOneToOne: false
            referencedRelation: 'game_content'
            referencedColumns: ['id']
          },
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
          name_flagged: boolean
          name_locked: boolean
          role: Database['public']['Enums']['user_role'] | null
        }
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          name_flagged?: boolean
          name_locked?: boolean
          role?: Database['public']['Enums']['user_role'] | null
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          name_flagged?: boolean
          name_locked?: boolean
          role?: Database['public']['Enums']['user_role'] | null
        }
        Relationships: []
      }
      student_avatars: {
        Row: {
          accessory: string | null
          colour: string
          pattern: string
          species: string
          student_id: string
        }
        Insert: {
          accessory?: string | null
          colour: string
          pattern: string
          species: string
          student_id: string
        }
        Update: {
          accessory?: string | null
          colour?: string
          pattern?: string
          species?: string
          student_id?: string
        }
        Relationships: []
      }
      reef_starter_claims: {
        Row: { class_id: string; claimed_at: string; student_id: string }
        Insert: { class_id: string; claimed_at?: string; student_id: string }
        Update: { class_id?: string; claimed_at?: string; student_id?: string }
        Relationships: []
      }
      reef_last_seen: {
        Row: { class_id: string; seen_at: string; student_id: string }
        Insert: { class_id: string; seen_at?: string; student_id: string }
        Update: { class_id?: string; seen_at?: string; student_id?: string }
        Relationships: []
      }
      student_cosmetics: {
        Row: {
          bought_at: string
          item_id: string
          student_id: string
        }
        Insert: {
          bought_at?: string
          item_id: string
          student_id: string
        }
        Update: {
          bought_at?: string
          item_id?: string
          student_id?: string
        }
        Relationships: []
      }
      student_equipped: {
        Row: {
          item_id: string
          slot: string
          student_id: string
        }
        Insert: {
          item_id: string
          slot: string
          student_id: string
        }
        Update: {
          item_id?: string
          slot?: string
          student_id?: string
        }
        Relationships: []
      }
      question_bank: {
        Row: {
          answer: string | null
          answer_index: number | null
          choices: Json
          created_at: string
          grade_level: number
          id: string
          prompt: string
          slug: string
          subject: string
          topic: string
        }
        Insert: {
          answer?: string | null
          answer_index?: number | null
          choices: Json
          created_at?: string
          grade_level: number
          id?: string
          prompt: string
          slug: string
          subject: string
          topic: string
        }
        Update: {
          answer?: string | null
          answer_index?: number | null
          choices?: Json
          created_at?: string
          grade_level?: number
          id?: string
          prompt?: string
          slug?: string
          subject?: string
          topic?: string
        }
        Relationships: []
      }
      worksheet_drafts: {
        Row: { created_at: string; id: string; teacher_id: string }
        Insert: { created_at?: string; id?: string; teacher_id?: string }
        Update: { created_at?: string; id?: string; teacher_id?: string }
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
      claim_worksheet_draft: { Args: never; Returns: number }
      classmate_name: { Args: { full_name: string; flagged: boolean }; Returns: string }
      delete_my_account: { Args: never; Returns: undefined }
      delete_student_data: { Args: { target_class: string; student: string }; Returns: boolean }
      equip_cosmetic: { Args: { slot: string; item_id: string | null }; Returns: undefined }
      finish_play: {
        Args: { session_id: string }
        Returns: {
          completed_at: string | null
          content_id: string | null
          game_instance_id: string
          id: string
          points: number | null
          practice_ids: string[] | null
          score: number | null
          stars: number | null
          started_at: string
          student_id: string
          total: number
        }
      }
      class_reef: {
        Args: { target_class: string }
        Returns: { active: number; average: number; unlocked: number }[]
      }
      class_reef_items: {
        Args: { target_class: string }
        Returns: {
          added_by: string | null
          id: string
          item_id: string
          level: number
          mine: boolean
          spent: number
          plot_id: string | null
          changed_at: string
          cheers: number
          cheered_today: boolean
          x: number | null
          y: number | null
        }[]
      }
      class_avatars: {
        Args: { target_class: string }
        Returns: {
          accessory: string | null
          colour: string
          display_name: string
          pattern: string
          species: string
          student_id: string
        }[]
      }
      buy_reef_item: {
        Args: {
          target_class: string
          item_id: string
          at_x?: number
          at_y?: number
          on_plot?: string
        }
        Returns: number
      }
      flag_student_name: { Args: { student: string; flagged: boolean }; Returns: undefined }
      purge_old_data: { Args: never; Returns: undefined }
      rename_student: { Args: { student: string; new_name: string }; Returns: undefined }
      release_worksheet_draft: { Args: { teacher: string }; Returns: undefined }
      upgrade_reef_item: { Args: { reef_item: string }; Returns: number }
      todays_review: {
        Args: never
        Returns: { game_id: string; game_title: string; question_id: string; step: number }[]
      }
      finish_review: { Args: { session_id: string }; Returns: number }
      cheer_reef_item: { Args: { reef_item: string }; Returns: number }
      set_student_supports: {
        Args: {
          target_class: string
          target_student: string
          extra: number
          aloud: boolean
          fewer: boolean
        }
        Returns: undefined
      }
      game_is_mine: { Args: { target_game: string }; Returns: boolean }
      refresh_join_code: { Args: { target_class: string }; Returns: string }
      start_question: {
        Args: { session_id: string; question_id: string; round_number?: number }
        Returns: undefined
      }
      claim_reef_starter: {
        Args: { target_class: string; item_id: string; on_plot: string }
        Returns: undefined
      }
      move_reef_item: {
        Args: { reef_item: string; at_x?: number; at_y?: number; on_plot?: string }
        Returns: undefined
      }
      remove_reef_item: { Args: { reef_item: string }; Returns: undefined }
      buy_cosmetic: { Args: { item_id: string }; Returns: number }
      class_leaderboard: {
        Args: { game_id: string }
        Returns: {
          is_me: boolean
          points: number
          score: number
          student_name: string
          total: number
        }[]
      }
      study_cards: {
        Args: { game_id: string }
        Returns: { answer: string; prompt: string; question_id: string }[]
      }
      class_goal_progress: {
        Args: { class_id: string }
        Returns: {
          game_id: string
          met_at: string
          student_id: string
        }[]
      }
      game_goal_status: {
        Args: { game_id: string }
        Returns: {
          goal_met: boolean
          student_id: string
        }[]
      }
      generate_join_code: { Args: never; Returns: string }
      my_coin_balance: { Args: never; Returns: number }
      play_rewards: {
        Args: { session_id: string }
        Returns: {
          coins_awarded: number
          previous_best_stars: number
          stars: number | null
        }[]
      }
      get_game_for_play: {
        Args: { game_id: string }
        Returns: {
          endless: boolean
          lives: number | null
          question_set: Json
          reveal_answers: boolean
          shuffle_choices: boolean
          shuffle_questions: boolean
          speed_bonus: boolean
          read_aloud: boolean
          template: Database['public']['Enums']['game_template']
          time_limit_seconds: number | null
          title: string
        }[]
      }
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
          join_locked: boolean
          leaderboard_enabled: boolean
          name: string
          reef_enabled: boolean
          reef_goal_by: string | null
          reef_goal_reward: string | null
          reef_goal_stars: number | null
          reef_name_tags: boolean
          reef_paused: boolean
          reef_unlocked: number
          rewards_enabled: boolean
          teacher_id: string
        }
      }
      save_question_set: {
        Args: { content_id: string; new_question_set: Json; new_title: string }
        Returns: string
      }
      set_my_role: {
        Args: { new_role: Database['public']['Enums']['user_role'] }
        Returns: {
          created_at: string
          display_name: string
          id: string
          name_flagged: boolean
          name_locked: boolean
          role: Database['public']['Enums']['user_role'] | null
        }
      }
      start_play: { Args: { game_id: string; only_ids?: string[] }; Returns: string }
      submit_answer: {
        Args: {
          answer_text?: string
          chosen_index?: number
          chosen_indexes?: number[]
          answer_list?: string[]
          elapsed_ms?: number
          question_id: string
          round_number?: number
          session_id: string
        }
        Returns: {
          correct_index: number | null
          correct_indexes: number[] | null
          correct_text: string | null
          explanation: string | null
          is_correct: boolean
          points: number
          recorded_index: number | null
        }[]
      }
      teaches_class: { Args: { target_class: string }; Returns: boolean }
    }
    Enums: {
      coin_reason:
        | 'first_correct'
        | 'star_milestone'
        | 'purchase'
        | 'reef_purchase'
        | 'reef_refund'
        | 'review'
      game_template: 'target-shoot' | 'fish-catch' | 'boat-race' | 'reef-runner' | 'quiz' | 'bubble-pop' | 'pearl-drop' | 'angler-light' | 'puffer-launch'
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
      coin_reason: ['first_correct', 'star_milestone', 'purchase', 'reef_purchase', 'reef_refund', 'review'],
      game_template: ['target-shoot', 'fish-catch', 'boat-race', 'reef-runner', 'quiz', 'bubble-pop', 'pearl-drop', 'angler-light', 'puffer-launch'],
      user_role: ['teacher', 'student'],
    },
  },
} as const
