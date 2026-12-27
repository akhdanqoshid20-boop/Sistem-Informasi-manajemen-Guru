
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "academic_years": {
                  Row: {
                    "created_at": string,"end_date": string,"id": string,"is_active": boolean,"name": string,"start_date": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_date": string,"id"?: string,"is_active"?: boolean,"name": string,"start_date": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"end_date"?: string,"id"?: string,"is_active"?: boolean,"name"?: string,"start_date"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"account_invitations": {
                  Row: {
                    "accepted_at": string | null,"created_at": string,"email": string,"id": string,"invited_by": string | null,"role": Database["public"]['Enums']["app_role"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accepted_at"?: string | null,"created_at"?: string,"email": string,"id"?: string,"invited_by"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Update: {
                    "accepted_at"?: string | null,"created_at"?: string,"email"?: string,"id"?: string,"invited_by"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "account_invitations_invited_by_fkey"
      columns: ["invited_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance_records": {
                  Row: {
                    "created_at": string,"id": string,"method": Database["public"]['Enums']["attendance_method"],"note": string | null,"recorded_at": string,"recorded_by": string | null,"session_id": string,"status": Database["public"]['Enums']["attendance_status"],"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"method": Database["public"]['Enums']["attendance_method"],"note"?: string | null,"recorded_at"?: string,"recorded_by"?: string | null,"session_id": string,"status": Database["public"]['Enums']["attendance_status"],"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"method"?: Database["public"]['Enums']["attendance_method"],"note"?: string | null,"recorded_at"?: string,"recorded_by"?: string | null,"session_id"?: string,"status"?: Database["public"]['Enums']["attendance_status"],"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_records_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_records_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "attendance_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_records_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance_sessions": {
                  Row: {
                    "academic_year_id": string,"class_id": string,"closed_at": string | null,"closed_by": string | null,"created_at": string,"id": string,"late_after": string | null,"name": string,"opened_by": string | null,"require_confirmation": boolean,"semester_id": string,"session_date": string,"status": Database["public"]['Enums']["session_status"],"subject_id": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"class_id": string,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"id"?: string,"late_after"?: string | null,"name": string,"opened_by"?: string | null,"require_confirmation"?: boolean,"semester_id": string,"session_date": string,"status"?: Database["public"]['Enums']["session_status"],"subject_id"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"class_id"?: string,"closed_at"?: string | null,"closed_by"?: string | null,"created_at"?: string,"id"?: string,"late_after"?: string | null,"name"?: string,"opened_by"?: string | null,"require_confirmation"?: boolean,"semester_id"?: string,"session_date"?: string,"status"?: Database["public"]['Enums']["session_status"],"subject_id"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_sessions_class_id_academic_year_id_fkey"
      columns: ["class_id","academic_year_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id","academic_year_id"]
    },{
      foreignKeyName: "attendance_sessions_closed_by_fkey"
      columns: ["closed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_sessions_opened_by_fkey"
      columns: ["opened_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_sessions_semester_id_academic_year_id_fkey"
      columns: ["semester_id","academic_year_id"]
isOneToOne: false
      referencedRelation: "semesters"
      referencedColumns: ["id","academic_year_id"]
    },{
      foreignKeyName: "attendance_sessions_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"attendance_status_history": {
                  Row: {
                    "changed_by": string | null,"created_at": string,"id": string,"method": Database["public"]['Enums']["attendance_method"],"new_status": Database["public"]['Enums']["attendance_status"],"note": string | null,"old_status": Database["public"]['Enums']["attendance_status"] | null,"session_id": string,"student_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "changed_by"?: string | null,"created_at"?: string,"id"?: string,"method": Database["public"]['Enums']["attendance_method"],"new_status": Database["public"]['Enums']["attendance_status"],"note"?: string | null,"old_status"?: Database["public"]['Enums']["attendance_status"] | null,"session_id": string,"student_id": string
                  }
                  Update: {
                    "changed_by"?: string | null,"created_at"?: string,"id"?: string,"method"?: Database["public"]['Enums']["attendance_method"],"new_status"?: Database["public"]['Enums']["attendance_status"],"note"?: string | null,"old_status"?: Database["public"]['Enums']["attendance_status"] | null,"session_id"?: string,"student_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_status_history_changed_by_fkey"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_status_history_session_id_fkey"
      columns: ["session_id"]
isOneToOne: false
      referencedRelation: "attendance_sessions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "attendance_status_history_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"changes": Json | null,"created_at": string,"entity": string,"entity_id": string | null,"id": string,"label": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"changes"?: Json | null,"created_at"?: string,"entity": string,"entity_id"?: string | null,"id"?: string,"label"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"changes"?: Json | null,"created_at"?: string,"entity"?: string,"entity_id"?: string | null,"id"?: string,"label"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"class_enrollments": {
                  Row: {
                    "academic_year_id": string,"class_id": string,"created_at": string,"id": string,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"class_id": string,"created_at"?: string,"id"?: string,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"class_id"?: string,"created_at"?: string,"id"?: string,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "class_enrollments_class_id_academic_year_id_fkey"
      columns: ["class_id","academic_year_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id","academic_year_id"]
    },{
      foreignKeyName: "class_enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"classes": {
                  Row: {
                    "academic_year_id": string,"created_at": string,"grade_id": string,"homeroom_teacher_id": string | null,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"created_at"?: string,"grade_id": string,"homeroom_teacher_id"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"created_at"?: string,"grade_id"?: string,"homeroom_teacher_id"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "classes_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "classes_grade_id_fkey"
      columns: ["grade_id"]
isOneToOne: false
      referencedRelation: "grades"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "classes_homeroom_teacher_id_fkey"
      columns: ["homeroom_teacher_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"education_levels": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"grade_components": {
                  Row: {
                    "academic_year_id": string,"assessed_on": string,"category": Database["public"]['Enums']["grade_category"],"class_id": string,"created_at": string,"id": string,"name": string,"semester_id": string,"sort_order": number,"subject_id": string,"updated_at": string,"weight": number
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"assessed_on"?: string,"category": Database["public"]['Enums']["grade_category"],"class_id": string,"created_at"?: string,"id"?: string,"name": string,"semester_id": string,"sort_order"?: number,"subject_id": string,"updated_at"?: string,"weight": number
                  }
                  Update: {
                    "academic_year_id"?: string,"assessed_on"?: string,"category"?: Database["public"]['Enums']["grade_category"],"class_id"?: string,"created_at"?: string,"id"?: string,"name"?: string,"semester_id"?: string,"sort_order"?: number,"subject_id"?: string,"updated_at"?: string,"weight"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "grade_components_class_id_academic_year_id_fkey"
      columns: ["class_id","academic_year_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id","academic_year_id"]
    },{
      foreignKeyName: "grade_components_semester_id_academic_year_id_fkey"
      columns: ["semester_id","academic_year_id"]
isOneToOne: false
      referencedRelation: "semesters"
      referencedColumns: ["id","academic_year_id"]
    },{
      foreignKeyName: "grade_components_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"grade_settings": {
                  Row: {
                    "created_at": string,"description": string,"id": string,"min_score": number,"predicate": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"id"?: string,"min_score": number,"predicate": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"id"?: string,"min_score"?: number,"predicate"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"grades": {
                  Row: {
                    "created_at": string,"education_level_id": string,"id": string,"name": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"education_level_id": string,"id"?: string,"name": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"education_level_id"?: string,"id"?: string,"name"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "grades_education_level_id_fkey"
      columns: ["education_level_id"]
isOneToOne: false
      referencedRelation: "education_levels"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "body": string,"created_at": string,"id": string,"link": string | null,"read_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title": string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: string,"link"?: string | null,"read_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"created_at": string,"email": string,"full_name": string,"id": string,"nip": string | null,"phone": string | null,"role": Database["public"]['Enums']["app_role"],"status": Database["public"]['Enums']["account_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"created_at"?: string,"email": string,"full_name"?: string,"id": string,"nip"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string
                  }
                  Update: {
                    "avatar_url"?: string | null,"created_at"?: string,"email"?: string,"full_name"?: string,"id"?: string,"nip"?: string | null,"phone"?: string | null,"role"?: Database["public"]['Enums']["app_role"],"status"?: Database["public"]['Enums']["account_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"schools": {
                  Row: {
                    "address": string | null,"created_at": string,"email": string | null,"id": string,"late_counts_present": boolean,"name": string,"npsn": string | null,"passing_grade": number,"phone": string | null,"principal_name": string | null,"principal_nip": string | null,"singleton": boolean,"timezone": string,"updated_at": string,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"late_counts_present"?: boolean,"name": string,"npsn"?: string | null,"passing_grade"?: number,"phone"?: string | null,"principal_name"?: string | null,"principal_nip"?: string | null,"singleton"?: boolean,"timezone"?: string,"updated_at"?: string,"website"?: string | null
                  }
                  Update: {
                    "address"?: string | null,"created_at"?: string,"email"?: string | null,"id"?: string,"late_counts_present"?: boolean,"name"?: string,"npsn"?: string | null,"passing_grade"?: number,"phone"?: string | null,"principal_name"?: string | null,"principal_nip"?: string | null,"singleton"?: boolean,"timezone"?: string,"updated_at"?: string,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"semesters": {
                  Row: {
                    "academic_year_id": string,"created_at": string,"end_date": string,"id": string,"is_active": boolean,"name": string | null,"start_date": string,"term": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"created_at"?: string,"end_date": string,"id"?: string,"is_active"?: boolean,"name"?: never,"start_date": string,"term": number,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"created_at"?: string,"end_date"?: string,"id"?: string,"is_active"?: boolean,"name"?: never,"start_date"?: string,"term"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "semesters_academic_year_id_fkey"
      columns: ["academic_year_id"]
isOneToOne: false
      referencedRelation: "academic_years"
      referencedColumns: ["id"]
    }
                  ]
                },"student_grades": {
                  Row: {
                    "component_id": string,"created_at": string,"graded_by": string | null,"id": string,"score": number,"student_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "component_id": string,"created_at"?: string,"graded_by"?: string | null,"id"?: string,"score": number,"student_id": string,"updated_at"?: string
                  }
                  Update: {
                    "component_id"?: string,"created_at"?: string,"graded_by"?: string | null,"id"?: string,"score"?: number,"student_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_grades_component_id_fkey"
      columns: ["component_id"]
isOneToOne: false
      referencedRelation: "grade_components"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_grades_graded_by_fkey"
      columns: ["graded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_grades_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"student_qr_tokens": {
                  Row: {
                    "created_at": string,"created_by": string | null,"id": string,"revoked_at": string | null,"student_id": string,"token": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"revoked_at"?: string | null,"student_id": string,"token"?: string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string | null,"id"?: string,"revoked_at"?: string | null,"student_id"?: string,"token"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_qr_tokens_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "student_qr_tokens_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"students": {
                  Row: {
                    "address": string | null,"birth_date": string | null,"birth_place": string | null,"created_at": string,"email": string | null,"full_name": string,"gender": Database["public"]['Enums']["gender"],"id": string,"nis": string,"nisn": string | null,"phone": string | null,"status": Database["public"]['Enums']["student_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"birth_date"?: string | null,"birth_place"?: string | null,"created_at"?: string,"email"?: string | null,"full_name": string,"gender": Database["public"]['Enums']["gender"],"id"?: string,"nis": string,"nisn"?: string | null,"phone"?: string | null,"status"?: Database["public"]['Enums']["student_status"],"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"birth_date"?: string | null,"birth_place"?: string | null,"created_at"?: string,"email"?: string | null,"full_name"?: string,"gender"?: Database["public"]['Enums']["gender"],"id"?: string,"nis"?: string,"nisn"?: string | null,"phone"?: string | null,"status"?: Database["public"]['Enums']["student_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subjects": {
                  Row: {
                    "code": string,"created_at": string,"grade_id": string | null,"id": string,"is_active": boolean,"name": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"grade_id"?: string | null,"id"?: string,"is_active"?: boolean,"name": string,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"grade_id"?: string | null,"id"?: string,"is_active"?: boolean,"name"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subjects_grade_id_fkey"
      columns: ["grade_id"]
isOneToOne: false
      referencedRelation: "grades"
      referencedColumns: ["id"]
    }
                  ]
                },"teacher_assignments": {
                  Row: {
                    "academic_year_id": string,"class_id": string,"created_at": string,"id": string,"semester_id": string,"subject_id": string,"teacher_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year_id": string,"class_id": string,"created_at"?: string,"id"?: string,"semester_id": string,"subject_id": string,"teacher_id": string,"updated_at"?: string
                  }
                  Update: {
                    "academic_year_id"?: string,"class_id"?: string,"created_at"?: string,"id"?: string,"semester_id"?: string,"subject_id"?: string,"teacher_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "teacher_assignments_class_id_academic_year_id_fkey"
      columns: ["class_id","academic_year_id"]
isOneToOne: false
      referencedRelation: "classes"
      referencedColumns: ["id","academic_year_id"]
    },{
      foreignKeyName: "teacher_assignments_semester_id_academic_year_id_fkey"
      columns: ["semester_id","academic_year_id"]
isOneToOne: false
      referencedRelation: "semesters"
      referencedColumns: ["id","academic_year_id"]
    },{
      foreignKeyName: "teacher_assignments_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "teacher_assignments_teacher_id_fkey"
      columns: ["teacher_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "final_grades": {
                  Row: {
                    "class_id": string,"component_count": number,"final_score": number | null,"graded_count": number,"provisional_score": number | null,"semester_id": string,"student_id": string,"subject_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "class_enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grade_components_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "activate_semester":
{ Args: { "p_semester": string }; Returns: undefined
                           },
"attendance_report":
{ Args: { "p_class"?: string,"p_from"?: string,"p_grade"?: string,"p_group": string,"p_semester"?: string,"p_session_name"?: string,"p_student"?: string,"p_subject"?: string,"p_to"?: string,"p_year"?: string }; Returns: Json
                           },
"close_attendance_session":
{ Args: { "p_mark_absent"?: boolean,"p_session": string }; Returns: number
                           },
"dashboard_summary":
{ Args: { "p_class"?: string,"p_date"?: string,"p_grade"?: string,"p_semester": string }; Returns: Json
                           },
"delete_attendance_session":
{ Args: { "p_session": string }; Returns: undefined
                           },
"enroll_students":
{ Args: { "p_class": string,"p_students": (string)[] }; Returns: number
                           },
"generate_qr_tokens":
{ Args: { "p_replace"?: boolean,"p_students": (string)[] }; Returns: number
                           },
"global_search":
{ Args: { "p_query": string }; Returns: Json
                           },
"import_students":
{ Args: { "p_rows": Json }; Returns: Json
                           },
"invite_account":
{ Args: { "p_email": string,"p_role": Database["public"]['Enums']["app_role"] }; Returns: string
                           },
"manage_account":
{ Args: { "p_role": Database["public"]['Enums']["app_role"],"p_status": Database["public"]['Enums']["account_status"],"p_user": string }; Returns: undefined
                           },
"open_attendance_session":
{ Args: { "p_class": string,"p_date": string,"p_late_after"?: string,"p_name": string,"p_require_confirmation"?: boolean,"p_subject": string }; Returns: string
                           },
"reopen_attendance_session":
{ Args: { "p_session": string }; Returns: undefined
                           },
"save_academic_year":
{ Args: { "p_end": string,"p_id": string,"p_name": string,"p_second_start": string,"p_start": string }; Returns: string
                           },
"save_grade_components":
{ Args: { "p_class": string,"p_items": Json,"p_semester": string,"p_subject": string }; Returns: undefined
                           },
"save_grade_settings":
{ Args: { "p_items": Json }; Returns: undefined
                           },
"save_student":
{ Args: { "p_student": Json }; Returns: string
                           },
"save_student_grades":
{ Args: { "p_class": string,"p_items": Json,"p_semester": string,"p_subject": string }; Returns: number
                           },
"scan_attendance":
{ Args: { "p_confirmed"?: boolean,"p_session": string,"p_token": string }; Returns: Json
                           },
"set_attendance":
{ Args: { "p_note"?: string,"p_session": string,"p_status": Database["public"]['Enums']["attendance_status"],"p_student": string }; Returns: Json
                           },
"teacher_directory":
{ Args: Record<PropertyKey, never>; Returns: {
              "full_name": string,"id": string
            }[]
                           }
          }
          Enums: {
            "account_status": "menunggu"|"aktif"|"nonaktif","app_role": "administrator"|"guru","attendance_method": "qr"|"manual"|"otomatis","attendance_status": "hadir"|"terlambat"|"izin"|"sakit"|"alpa","gender": "L"|"P","grade_category": "tugas"|"kuis"|"praktik"|"ulangan_harian"|"uts"|"uas","session_status": "dibuka"|"ditutup","student_status": "aktif"|"lulus"|"pindah"|"nonaktif"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "account_status": ["menunggu", "aktif", "nonaktif"],"app_role": ["administrator", "guru"],"attendance_method": ["qr", "manual", "otomatis"],"attendance_status": ["hadir", "terlambat", "izin", "sakit", "alpa"],"gender": ["L", "P"],"grade_category": ["tugas", "kuis", "praktik", "ulangan_harian", "uts", "uas"],"session_status": ["dibuka", "ditutup"],"student_status": ["aktif", "lulus", "pindah", "nonaktif"]
          }
        }
} as const
