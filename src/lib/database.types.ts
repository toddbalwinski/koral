// Generated from supabase/migrations by scripts/gen-types.sh (npm run types:gen). Do not edit:
// CI regenerates it and fails when this file is out of date.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      admin_log: {
        Row: {
          action: string
          admin_email: string
          created_at: string
          detail: string
          id: number
          person: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_email: string
          created_at?: string
          detail?: string
          id?: never
          person?: string | null
        }
        Update: {
          action?: string
          admin_email?: string
          created_at?: string
          detail?: string
          id?: never
          person?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'admin_log_person_fkey'
            columns: ['person']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      admins: {
        Row: {
          added_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          email: string
        }
        Update: {
          added_at?: string
          email?: string
        }
        Relationships: []
      }
      ai_calls: {
        Row: {
          created_at: string
          duration_ms: number
          http_status: number | null
          id: number
          input_tokens: number | null
          model: string
          outcome: string
          output_tokens: number | null
          provider: string
          questions: number | null
          template: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms: number
          http_status?: number | null
          id?: never
          input_tokens?: number | null
          model: string
          outcome: string
          output_tokens?: number | null
          provider: string
          questions?: number | null
          template?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number
          http_status?: number | null
          id?: never
          input_tokens?: number | null
          model?: string
          outcome?: string
          output_tokens?: number | null
          provider?: string
          questions?: number | null
          template?: string | null
        }
        Relationships: []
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
        ComputedFields: never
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
        ComputedFields: never
        Insert: {
          created_at?: string
          grade_level: number
          id?: string
          join_code?: string
          join_locked?: boolean
          leaderboard_enabled?: boolean
          name: string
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
          join_locked?: boolean
          leaderboard_enabled?: boolean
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
        ComputedFields: never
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
        ComputedFields: never
        Insert: {
          amount: number
          cosmetic_id?: string | null
          created_at?: string
          game_id?: string | null
          id?: string
          question_id?: string | null
          reason: Database['public']['Enums']['coin_reason']
          reef_catalog_id?: string | null
          reef_item_id?: string | null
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
          reef_catalog_id?: string | null
          reef_item_id?: string | null
          session_id?: string | null
          star_level?: number | null
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'coin_ledger_cosmetic_id_fkey'
            columns: ['cosmetic_id']
            isOneToOne: false
            referencedRelation: 'cosmetic_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'coin_ledger_game_id_fkey'
            columns: ['game_id']
            isOneToOne: false
            referencedRelation: 'game_instances'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'coin_ledger_reef_catalog_id_fkey'
            columns: ['reef_catalog_id']
            isOneToOne: false
            referencedRelation: 'reef_catalog'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'coin_ledger_reef_item_id_fkey'
            columns: ['reef_item_id']
            isOneToOne: false
            referencedRelation: 'reef_items'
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
      cosmetic_items: {
        Row: {
          id: string
          name: string
          price: number
          slot: string
        }
        ComputedFields: never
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
          question_set: NonNullable<Json>
          subject: string | null
          tags: string[]
          teacher_id: string
          title: string
          worksheet_id: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          question_set: NonNullable<Json>
          subject?: string | null
          tags?: string[]
          teacher_id?: string
          title: string
          worksheet_id?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          question_set?: NonNullable<Json>
          subject?: string | null
          tags?: string[]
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
      game_folders: {
        Row: {
          class_id: string
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: 'game_folders_class_id_fkey'
            columns: ['class_id']
            isOneToOne: false
            referencedRelation: 'classes'
            referencedColumns: ['id']
          },
        ]
      }
      game_instances: {
        Row: {
          archived_at: string | null
          class_id: string
          closes_at: string | null
          content_id: string
          created_at: string
          done_at: string | null
          due_at: string | null
          endless: boolean
          endless_star_rounds: number
          folder_id: string | null
          goal_finish_percent: number
          goal_percent: number | null
          id: string
          label: string | null
          lives: number | null
          max_attempts: number | null
          opens_at: string | null
          pinned: boolean
          reveal_answers: boolean
          shuffle_choices: boolean
          shuffle_questions: boolean
          speed_bonus: boolean
          student_ids: string[] | null
          template: Database['public']['Enums']['game_template']
          time_limit_seconds: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          class_id: string
          closes_at?: string | null
          content_id: string
          created_at?: string
          done_at?: string | null
          due_at?: string | null
          endless?: boolean
          endless_star_rounds?: number
          folder_id?: string | null
          goal_finish_percent?: number
          goal_percent?: number | null
          id?: string
          label?: string | null
          lives?: number | null
          max_attempts?: number | null
          opens_at?: string | null
          pinned?: boolean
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
          archived_at?: string | null
          class_id?: string
          closes_at?: string | null
          content_id?: string
          created_at?: string
          done_at?: string | null
          due_at?: string | null
          endless?: boolean
          endless_star_rounds?: number
          folder_id?: string | null
          goal_finish_percent?: number
          goal_percent?: number | null
          id?: string
          label?: string | null
          lives?: number | null
          max_attempts?: number | null
          opens_at?: string | null
          pinned?: boolean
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
          {
            foreignKeyName: 'game_instances_folder_fkey'
            columns: ['folder_id', 'class_id']
            isOneToOne: false
            referencedRelation: 'game_folders'
            referencedColumns: ['id', 'class_id']
          },
        ]
      }
      invite_attempts: {
        Row: {
          tried_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          tried_at?: string
          user_id: string
        }
        Update: {
          tried_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'invite_attempts_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      join_attempts: {
        Row: {
          student_id: string
          tried_at: string
        }
        ComputedFields: never
        Insert: {
          student_id: string
          tried_at?: string
        }
        Update: {
          student_id?: string
          tried_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'join_attempts_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      play_answers: {
        Row: {
          answer_list: string[] | null
          answer_text: string | null
          answered_at: string
          big: boolean
          chosen_index: number | null
          chosen_indexes: number[] | null
          elapsed_ms: number | null
          is_correct: boolean
          points: number
          question_id: string
          round: number
          session_id: string
          shielded: boolean
          speed_points: number | null
          streak_points: number | null
        }
        ComputedFields: never
        Insert: {
          answer_list?: string[] | null
          answer_text?: string | null
          answered_at?: string
          big?: boolean
          chosen_index?: number | null
          chosen_indexes?: number[] | null
          elapsed_ms?: number | null
          is_correct: boolean
          points?: number
          question_id: string
          round?: number
          session_id: string
          shielded?: boolean
          speed_points?: number | null
          streak_points?: number | null
        }
        Update: {
          answer_list?: string[] | null
          answer_text?: string | null
          answered_at?: string
          big?: boolean
          chosen_index?: number | null
          chosen_indexes?: number[] | null
          elapsed_ms?: number | null
          is_correct?: boolean
          points?: number
          question_id?: string
          round?: number
          session_id?: string
          shielded?: boolean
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
      play_question_starts: {
        Row: {
          question_id: string
          round: number
          session_id: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          question_id: string
          round?: number
          session_id: string
          started_at?: string
        }
        Update: {
          question_id?: string
          round?: number
          session_id?: string
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'play_question_starts_session_id_fkey'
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
          shield: boolean
          slowmo: boolean
          stars: number | null
          started_at: string
          student_id: string
          total: number
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          content_id?: string | null
          game_instance_id: string
          id?: string
          points?: number | null
          practice_ids?: string[] | null
          score?: number | null
          shield?: boolean
          slowmo?: boolean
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
          shield?: boolean
          slowmo?: boolean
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
          tours_seen: string[]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string
          id: string
          name_flagged?: boolean
          name_locked?: boolean
          role?: Database['public']['Enums']['user_role'] | null
          tours_seen?: string[]
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          name_flagged?: boolean
          name_locked?: boolean
          role?: Database['public']['Enums']['user_role'] | null
          tours_seen?: string[]
        }
        Relationships: []
      }
      question_bank: {
        Row: {
          answer: string | null
          answer_index: number | null
          choices: NonNullable<Json>
          created_at: string
          grade_level: number
          id: string
          prompt: string
          slug: string
          subject: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answer_index?: number | null
          choices: NonNullable<Json>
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
          choices?: NonNullable<Json>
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
      reef_catalog: {
        Row: {
          district: string
          id: string
          kind: string
          name: string
          price: number
          size: string | null
          unlock: number
        }
        ComputedFields: never
        Insert: {
          district?: string
          id: string
          kind: string
          name: string
          price: number
          size?: string | null
          unlock: number
        }
        Update: {
          district?: string
          id?: string
          kind?: string
          name?: string
          price?: number
          size?: string | null
          unlock?: number
        }
        Relationships: [
          {
            foreignKeyName: 'reef_catalog_district_fkey'
            columns: ['district']
            isOneToOne: false
            referencedRelation: 'reef_districts'
            referencedColumns: ['id']
          },
        ]
      }
      reef_cheers: {
        Row: {
          cheered_on: string
          reef_item_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          cheered_on?: string
          reef_item_id: string
          student_id: string
        }
        Update: {
          cheered_on?: string
          reef_item_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'reef_cheers_reef_item_id_fkey'
            columns: ['reef_item_id']
            isOneToOne: false
            referencedRelation: 'reef_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reef_cheers_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      reef_districts: {
        Row: {
          h: number
          id: string
          name: string
          w: number
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          h: number
          id: string
          name: string
          w: number
          x: number
          y: number
        }
        Update: {
          h?: number
          id?: string
          name?: string
          w?: number
          x?: number
          y?: number
        }
        Relationships: []
      }
      reef_items: {
        Row: {
          changed_at: string
          class_id: string
          created_at: string
          id: string
          item_id: string
          level: number
          owner_id: string | null
          plot_id: string | null
          x: number | null
          y: number | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          class_id: string
          created_at?: string
          id?: string
          item_id: string
          level?: number
          owner_id?: string | null
          plot_id?: string | null
          x?: number | null
          y?: number | null
        }
        Update: {
          changed_at?: string
          class_id?: string
          created_at?: string
          id?: string
          item_id?: string
          level?: number
          owner_id?: string | null
          plot_id?: string | null
          x?: number | null
          y?: number | null
        }
        Relationships: [
          {
            foreignKeyName: 'reef_items_class_id_fkey'
            columns: ['class_id']
            isOneToOne: false
            referencedRelation: 'classes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reef_items_item_id_fkey'
            columns: ['item_id']
            isOneToOne: false
            referencedRelation: 'reef_catalog'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reef_items_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reef_items_plot_id_fkey'
            columns: ['plot_id']
            isOneToOne: false
            referencedRelation: 'reef_plots'
            referencedColumns: ['id']
          },
        ]
      }
      reef_last_seen: {
        Row: {
          class_id: string
          seen_at: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          seen_at?: string
          student_id: string
        }
        Update: {
          class_id?: string
          seen_at?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'reef_last_seen_class_id_fkey'
            columns: ['class_id']
            isOneToOne: false
            referencedRelation: 'classes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reef_last_seen_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      reef_plots: {
        Row: {
          district: string
          id: string
          size: string
          x: number
          y: number
        }
        ComputedFields: never
        Insert: {
          district: string
          id: string
          size: string
          x: number
          y: number
        }
        Update: {
          district?: string
          id?: string
          size?: string
          x?: number
          y?: number
        }
        Relationships: [
          {
            foreignKeyName: 'reef_plots_district_fkey'
            columns: ['district']
            isOneToOne: false
            referencedRelation: 'reef_districts'
            referencedColumns: ['id']
          },
        ]
      }
      reef_starter_claims: {
        Row: {
          claimed_at: string
          class_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string
          class_id: string
          student_id: string
        }
        Update: {
          claimed_at?: string
          class_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'reef_starter_claims_class_id_fkey'
            columns: ['class_id']
            isOneToOne: false
            referencedRelation: 'classes'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reef_starter_claims_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      review_items: {
        Row: {
          due_on: string
          game_id: string
          question_id: string
          step: number
          student_id: string
        }
        ComputedFields: never
        Insert: {
          due_on: string
          game_id: string
          question_id: string
          step?: number
          student_id: string
        }
        Update: {
          due_on?: string
          game_id?: string
          question_id?: string
          step?: number
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'review_items_game_id_fkey'
            columns: ['game_id']
            isOneToOne: false
            referencedRelation: 'game_instances'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'review_items_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      review_sessions: {
        Row: {
          session_id: string
        }
        ComputedFields: never
        Insert: {
          session_id: string
        }
        Update: {
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'review_sessions_session_id_fkey'
            columns: ['session_id']
            isOneToOne: true
            referencedRelation: 'play_sessions'
            referencedColumns: ['id']
          },
        ]
      }
      student_avatars: {
        Row: {
          accessory: string | null
          colour: string
          pattern: string
          species: string
          student_id: string
        }
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: 'student_avatars_student_id_fkey'
            columns: ['student_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      student_cosmetics: {
        Row: {
          bought_at: string
          item_id: string
          student_id: string
        }
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: 'student_cosmetics_item_id_fkey'
            columns: ['item_id']
            isOneToOne: false
            referencedRelation: 'cosmetic_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'student_cosmetics_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      student_equipped: {
        Row: {
          item_id: string
          slot: string
          student_id: string
        }
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: 'student_equipped_item_id_fkey'
            columns: ['item_id']
            isOneToOne: false
            referencedRelation: 'cosmetic_items'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'student_equipped_student_id_fkey'
            columns: ['student_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'student_equipped_student_id_item_id_fkey'
            columns: ['student_id', 'item_id']
            isOneToOne: false
            referencedRelation: 'student_cosmetics'
            referencedColumns: ['student_id', 'item_id']
          },
        ]
      }
      student_folders: {
        Row: {
          class_id: string
          created_at: string
          id: string
          name: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          class_id: string
          created_at?: string
          id?: string
          name: string
          student_id?: string
        }
        Update: {
          class_id?: string
          created_at?: string
          id?: string
          name?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'student_folders_class_id_student_id_fkey'
            columns: ['class_id', 'student_id']
            isOneToOne: false
            referencedRelation: 'class_members'
            referencedColumns: ['class_id', 'student_id']
          },
        ]
      }
      student_game_marks: {
        Row: {
          archived_at: string | null
          class_id: string
          folder_id: string | null
          game_id: string
          pinned: boolean
          student_id: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          class_id: string
          folder_id?: string | null
          game_id: string
          pinned?: boolean
          student_id?: string
        }
        Update: {
          archived_at?: string | null
          class_id?: string
          folder_id?: string | null
          game_id?: string
          pinned?: boolean
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'student_game_marks_class_id_student_id_fkey'
            columns: ['class_id', 'student_id']
            isOneToOne: false
            referencedRelation: 'class_members'
            referencedColumns: ['class_id', 'student_id']
          },
          {
            foreignKeyName: 'student_game_marks_folder_id_class_id_student_id_fkey'
            columns: ['folder_id', 'class_id', 'student_id']
            isOneToOne: false
            referencedRelation: 'student_folders'
            referencedColumns: ['id', 'class_id', 'student_id']
          },
          {
            foreignKeyName: 'student_game_marks_game_id_class_id_fkey'
            columns: ['game_id', 'class_id']
            isOneToOne: false
            referencedRelation: 'game_instances'
            referencedColumns: ['id', 'class_id']
          },
        ]
      }
      teacher_invites: {
        Row: {
          code: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by: string
          expires_at?: string
          id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'teacher_invites_created_by_fkey'
            columns: ['created_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'teacher_invites_used_by_fkey'
            columns: ['used_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      teacher_questions: {
        Row: {
          created_at: string
          grade_level: number | null
          id: string
          question: NonNullable<Json>
          shared: boolean
          source: string
          subject: string | null
          tags: string[]
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          grade_level?: number | null
          id?: string
          question: NonNullable<Json>
          shared?: boolean
          source?: string
          subject?: string | null
          tags?: string[]
          teacher_id?: string
        }
        Update: {
          created_at?: string
          grade_level?: number | null
          id?: string
          question?: NonNullable<Json>
          shared?: boolean
          source?: string
          subject?: string | null
          tags?: string[]
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'teacher_questions_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      worksheet_drafts: {
        Row: {
          created_at: string
          finished_at: string | null
          id: string
          teacher_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          finished_at?: string | null
          id?: string
          teacher_id?: string
        }
        Update: {
          created_at?: string
          finished_at?: string | null
          id?: string
          teacher_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'worksheet_drafts_teacher_id_fkey'
            columns: ['teacher_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      worksheets: {
        Row: {
          created_at: string
          id: string
          storage_path: string | null
          teacher_id: string
          title: string
        }
        ComputedFields: never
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
      admin_add_student: { Args: { student: string; target_class: string }; Returns: undefined }
      admin_check: {
        Args: { action?: string; detail?: string; person?: string }
        Returns: undefined
      }
      admin_class_students: {
        Args: { target_class: string }
        Returns: {
          display_name: string
          email: string
          id: string
          joined_at: string
          plays: number
        }[]
      }
      admin_classes: {
        Args: { page?: number; search?: string }
        Returns: {
          created_at: string
          games: number
          grade_level: number
          id: string
          join_code: string
          name: string
          plays_this_week: number
          students: number
          teacher_email: string
          teacher_id: string
          teacher_name: string
          total: number
        }[]
      }
      admin_delete_class: { Args: { target_class: string }; Returns: undefined }
      admin_delete_person: { Args: { person: string }; Returns: undefined }
      admin_game_questions: { Args: { target_game: string }; Returns: Json }
      admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_people: {
        Args: { only_role?: string; page?: number; search?: string }
        Returns: {
          classes: Json
          created_at: string
          display_name: string
          email: string
          id: string
          is_admin: boolean
          last_sign_in_at: string
          plays: number
          role: Database['public']['Enums']['user_role']
          total: number
        }[]
      }
      admin_remove_student: { Args: { student: string; target_class: string }; Returns: undefined }
      admin_rename_person: { Args: { new_name: string; person: string }; Returns: undefined }
      admin_set_role: {
        Args: { new_role: Database['public']['Enums']['user_role']; person: string }
        Returns: undefined
      }
      admin_start_view: { Args: { person: string }; Returns: undefined }
      admin_update_class: {
        Args: { new_grade: number; new_name: string; new_teacher: string; target_class: string }
        Returns: undefined
      }
      answer_key: { Args: { t: string }; Returns: string }
      answer_number: { Args: { t: string }; Returns: number[] }
      api_pre_request: { Args: Record<PropertyKey, never>; Returns: undefined }
      buy_cosmetic: { Args: { item_id: string }; Returns: number }
      buy_reef_item: {
        Args: {
          at_x: number
          at_y: number
          item_id: string
          on_plot?: string
          target_class: string
        }
        Returns: number
      }
      cheer_reef_item: { Args: { reef_item: string }; Returns: number }
      claim_reef_starter: {
        Args: { item_id: string; on_plot: string; target_class: string }
        Returns: undefined
      }
      claim_worksheet_draft: { Args: Record<PropertyKey, never>; Returns: number }
      class_active_students: {
        Args: { target_class: string }
        Returns: {
          student_id: string
        }[]
      }
      class_avatars: {
        Args: { target_class: string }
        Returns: {
          accessory: string
          colour: string
          display_name: string
          pattern: string
          species: string
          student_id: string
        }[]
      }
      class_goal_progress: {
        Args: { class_id: string }
        Returns: {
          game_id: string
          met_at: string
          student_id: string
        }[]
      }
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
      class_reef: {
        Args: { target_class: string }
        Returns: {
          active: number
          average: number
          unlocked: number
        }[]
      }
      class_reef_average: { Args: { target_class: string }; Returns: number }
      class_reef_items: {
        Args: { target_class: string }
        Returns: {
          added_by: string
          changed_at: string
          cheered_today: boolean
          cheers: number
          id: string
          item_id: string
          level: number
          mine: boolean
          plot_id: string
          spent: number
          x: number
          y: number
        }[]
      }
      classmate_name: { Args: { flagged: boolean; full_name: string }; Returns: string }
      create_teacher_invite: { Args: Record<PropertyKey, never>; Returns: string }
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: undefined }
      delete_student_data: { Args: { student: string; target_class: string }; Returns: boolean }
      equip_cosmetic: { Args: { item_id: string; slot: string }; Returns: undefined }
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
          shield: boolean
          slowmo: boolean
          stars: number | null
          started_at: string
          student_id: string
          total: number
        }
        SetofOptions: {
          from: '*'
          to: 'play_sessions'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finish_review: { Args: { session_id: string }; Returns: number }
      finish_worksheet_draft: { Args: { teacher: string }; Returns: undefined }
      flag_student_name: { Args: { flagged: boolean; student: string }; Returns: undefined }
      game_goal_status: {
        Args: { game_id: string }
        Returns: {
          goal_met: boolean
          student_id: string
        }[]
      }
      game_is_mine: { Args: { target_game: string }; Returns: boolean }
      generate_join_code: { Args: Record<PropertyKey, never>; Returns: string }
      get_game_for_play: {
        Args: { game_id: string }
        Returns: {
          endless: boolean
          lives: number
          question_set: Json
          read_aloud: boolean
          reveal_answers: boolean
          shuffle_choices: boolean
          shuffle_questions: boolean
          speed_bonus: boolean
          template: Database['public']['Enums']['game_template']
          time_limit_seconds: number
          title: string
        }[]
      }
      in_class: { Args: { target_class: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_admin_account: { Args: { person: string }; Returns: boolean }
      is_my_student: { Args: { target_student: string }; Returns: boolean }
      is_teacher: { Args: Record<PropertyKey, never>; Returns: boolean }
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
        SetofOptions: {
          from: '*'
          to: 'classes'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      label_question_set: {
        Args: { content_id: string; new_subject: string; new_tags: string[] }
        Returns: undefined
      }
      mark_tour_seen: { Args: { tour: string }; Returns: undefined }
      move_reef_item: {
        Args: { at_x: number; at_y: number; on_plot?: string; reef_item: string }
        Returns: undefined
      }
      my_class_teachers: {
        Args: Record<PropertyKey, never>
        Returns: {
          class_id: string
          teacher_name: string
        }[]
      }
      my_coin_balance: { Args: Record<PropertyKey, never>; Returns: number }
      play_meets_goal: {
        Args: {
          game: Omit<
            Database['public']['Tables']['game_instances']['Row'],
            Database['public']['Tables']['game_instances']['ComputedFields']
          >
          play: Omit<
            Database['public']['Tables']['play_sessions']['Row'],
            Database['public']['Tables']['play_sessions']['ComputedFields']
          >
        }
        Returns: boolean
      }
      play_rewards: {
        Args: { session_id: string }
        Returns: {
          coins_awarded: number
          previous_best_stars: number
          stars: number
        }[]
      }
      purge_old_data: { Args: Record<PropertyKey, never>; Returns: undefined }
      reef_in_a_district: { Args: { at_x: number; at_y: number }; Returns: boolean }
      reef_items_for: { Args: { average: number }; Returns: number }
      reef_spender: { Args: { target_class: string }; Returns: number }
      refresh_join_code: { Args: { target_class: string }; Returns: string }
      release_worksheet_draft: { Args: { teacher: string }; Returns: undefined }
      remove_reef_item: { Args: { reef_item: string }; Returns: undefined }
      rename_student: { Args: { new_name: string; student: string }; Returns: undefined }
      review_interval: { Args: { new_step: number }; Returns: number }
      save_question_set: {
        Args: { content_id: string; new_question_set: Json; new_title: string }
        Returns: string
      }
      set_my_role: {
        Args: { invite_code?: string; new_role: Database['public']['Enums']['user_role'] }
        Returns: {
          created_at: string
          display_name: string
          id: string
          name_flagged: boolean
          name_locked: boolean
          role: Database['public']['Enums']['user_role'] | null
          tours_seen: string[]
        }
        SetofOptions: {
          from: '*'
          to: 'profiles'
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_student_supports: {
        Args: {
          aloud: boolean
          extra: number
          fewer: boolean
          target_class: string
          target_student: string
        }
        Returns: undefined
      }
      start_play: { Args: { game_id: string; only_ids?: string[] }; Returns: string }
      start_question: {
        Args: { question_id: string; round_number?: number; session_id: string }
        Returns: undefined
      }
      study_cards: {
        Args: { game_id: string }
        Returns: {
          answer: string
          prompt: string
          question_id: string
        }[]
      }
      submit_answer: {
        Args: {
          answer_list?: string[]
          answer_text?: string
          chosen_index?: number
          chosen_indexes?: number[]
          elapsed_ms?: number
          question_id: string
          round_number?: number
          session_id: string
        }
        Returns: {
          big: boolean
          correct_index: number
          correct_indexes: number[]
          correct_text: string
          explanation: string
          is_correct: boolean
          points: number
          recorded_index: number
          shield: boolean
          shielded: boolean
          slowmo: boolean
        }[]
      }
      teaches_class: { Args: { target_class: string }; Returns: boolean }
      todays_review: {
        Args: Record<PropertyKey, never>
        Returns: {
          game_id: string
          game_title: string
          question_id: string
          step: number
        }[]
      }
      upgrade_reef_item: { Args: { reef_item: string }; Returns: number }
      valid_tags: { Args: { tags: string[] }; Returns: boolean }
      wait_words: { Args: { seconds: number }; Returns: string }
      who_am_i: { Args: Record<PropertyKey, never>; Returns: string }
      worksheet_draft_allowance: { Args: Record<PropertyKey, never>; Returns: Json }
      worksheet_draft_limits: { Args: { teacher: string }; Returns: Json }
    }
    Enums: {
      coin_reason:
        'first_correct' | 'star_milestone' | 'purchase' | 'reef_purchase' | 'reef_refund' | 'review'
      game_template:
        | 'target-shoot'
        | 'fish-catch'
        | 'boat-race'
        | 'reef-runner'
        | 'quiz'
        | 'bubble-pop'
        | 'pearl-drop'
        | 'angler-light'
        | 'reef-defense'
        | 'puffer-launch'
      user_role: 'teacher' | 'student'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      coin_reason: [
        'first_correct',
        'star_milestone',
        'purchase',
        'reef_purchase',
        'reef_refund',
        'review',
      ],
      game_template: [
        'target-shoot',
        'fish-catch',
        'boat-race',
        'reef-runner',
        'quiz',
        'bubble-pop',
        'pearl-drop',
        'angler-light',
        'reef-defense',
        'puffer-launch',
      ],
      user_role: ['teacher', 'student'],
    },
  },
} as const
