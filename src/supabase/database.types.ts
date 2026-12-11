
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "activity": {
                  Row: {
                    "action": Database["public"]['Enums']["activity_action"],"changed_at": string,"changed_by": string | null,"id": number,"new": Json | null,"old": Json | null,"row_id": string,"space_id": string,"table_name": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "action": Database["public"]['Enums']["activity_action"],"changed_at"?: string,"changed_by"?: string | null,"id"?: never,"new"?: Json | null,"old"?: Json | null,"row_id": string,"space_id": string,"table_name": string,"version"?: number
                  }
                  Update: {
                    "action"?: Database["public"]['Enums']["activity_action"],"changed_at"?: string,"changed_by"?: string | null,"id"?: never,"new"?: Json | null,"old"?: Json | null,"row_id"?: string,"space_id"?: string,"table_name"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "activity_changed_by_profiles_id_fk"
      columns: ["changed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "activity_space_id_spaces_id_fk"
      columns: ["space_id"]
isOneToOne: false
      referencedRelation: "spaces"
      referencedColumns: ["id"]
    }
                  ]
                },"budget_exclusions": {
                  Row: {
                    "budget_id": string,"transaction_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "budget_id": string,"transaction_id": string,"version"?: number
                  }
                  Update: {
                    "budget_id"?: string,"transaction_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "budget_exclusions_budget_id_budgets_id_fk"
      columns: ["budget_id"]
isOneToOne: false
      referencedRelation: "budgets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "budget_exclusions_transaction_id_transactions_id_fk"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transaction_details"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "budget_exclusions_transaction_id_transactions_id_fk"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"budgets": {
                  Row: {
                    "account_ids": (string)[] | null,"amount": number,"carry_overspent": boolean,"carry_unspent": boolean,"category_ids": (string)[] | null,"created_at": string,"currency": string,"ends_on": string | null,"every": number | null,"id": string,"name": string,"space_id": string,"starts_on": string,"unit": Database["public"]['Enums']["repeat_unit"] | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "account_ids"?: (string)[] | null,"amount": number,"carry_overspent"?: boolean,"carry_unspent"?: boolean,"category_ids"?: (string)[] | null,"created_at"?: string,"currency": string,"ends_on"?: string | null,"every"?: number | null,"id"?: string,"name": string,"space_id": string,"starts_on": string,"unit"?: Database["public"]['Enums']["repeat_unit"] | null,"version"?: number
                  }
                  Update: {
                    "account_ids"?: (string)[] | null,"amount"?: number,"carry_overspent"?: boolean,"carry_unspent"?: boolean,"category_ids"?: (string)[] | null,"created_at"?: string,"currency"?: string,"ends_on"?: string | null,"every"?: number | null,"id"?: string,"name"?: string,"space_id"?: string,"starts_on"?: string,"unit"?: Database["public"]['Enums']["repeat_unit"] | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "budgets_currency_currencies_code_fk"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "budgets_space_id_spaces_id_fk"
      columns: ["space_id"]
isOneToOne: false
      referencedRelation: "spaces"
      referencedColumns: ["id"]
    }
                  ]
                },"currencies": {
                  Row: {
                    "code": string,"decimals": number,"rates_by_hand": boolean,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"decimals": number,"rates_by_hand"?: boolean,"version"?: number
                  }
                  Update: {
                    "code"?: string,"decimals"?: number,"rates_by_hand"?: boolean,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"deleted_rows": {
                  Row: {
                    "id": number,"key": NonNullable<Json>,"table_name": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "id"?: never,"key": NonNullable<Json>,"table_name": string,"version": number
                  }
                  Update: {
                    "id"?: never,"key"?: NonNullable<Json>,"table_name"?: string,"version"?: number
                  }
                  Relationships: [
                    
                  ]
                },"exchange_rate_history_starts": {
                  Row: {
                    "checked_on": string,"currency": string,"provider": string,"starts_on": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "checked_on": string,"currency": string,"provider": string,"starts_on": string,"version"?: number
                  }
                  Update: {
                    "checked_on"?: string,"currency"?: string,"provider"?: string,"starts_on"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "exchange_rate_history_starts_currency_currencies_code_fk"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"exchange_rates": {
                  Row: {
                    "currency": string,"date": string,"rate": number,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "currency": string,"date": string,"rate": number,"version"?: number
                  }
                  Update: {
                    "currency"?: string,"date"?: string,"rate"?: number,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "exchange_rates_currency_currencies_code_fk"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"invite_codes": {
                  Row: {
                    "code_hash": string,"created_at": string,"expires_at": string,"used_at": string | null,"used_by": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "code_hash": string,"created_at"?: string,"expires_at"?: string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Update: {
                    "code_hash"?: string,"created_at"?: string,"expires_at"?: string,"used_at"?: string | null,"used_by"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"ledger_accounts": {
                  Row: {
                    "archived": boolean,"built_in": Database["public"]['Enums']["built_in_category"] | null,"color": Database["public"]['Enums']["color"] | null,"created_at": string,"currency": string | null,"icon": string | null,"id": string,"kept_out_of_settling": boolean,"kind": Database["public"]['Enums']["ledger_account_kind"],"name": string | null,"parent_id": string | null,"position": number,"space_id": string,"target_share": number | null,"version": number,"came_with_space": boolean | null
                  }
                  ComputedFields: "came_with_space"
                  Insert: {
                    "archived"?: boolean,"built_in"?: Database["public"]['Enums']["built_in_category"] | null,"color"?: Database["public"]['Enums']["color"] | null,"created_at"?: string,"currency"?: string | null,"icon"?: string | null,"id"?: string,"kept_out_of_settling"?: boolean,"kind": Database["public"]['Enums']["ledger_account_kind"],"name"?: string | null,"parent_id"?: string | null,"position"?: number,"space_id": string,"target_share"?: number | null,"version"?: number
                  }
                  Update: {
                    "archived"?: boolean,"built_in"?: Database["public"]['Enums']["built_in_category"] | null,"color"?: Database["public"]['Enums']["color"] | null,"created_at"?: string,"currency"?: string | null,"icon"?: string | null,"id"?: string,"kept_out_of_settling"?: boolean,"kind"?: Database["public"]['Enums']["ledger_account_kind"],"name"?: string | null,"parent_id"?: string | null,"position"?: number,"space_id"?: string,"target_share"?: number | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "ledger_accounts_currency_currencies_code_fk"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "ledger_accounts_parent_id_ledger_accounts_id_fk"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_accounts_parent_id_ledger_accounts_id_fk"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_accounts_parent_id_ledger_accounts_id_fk"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_accounts_space_id_spaces_id_fk"
      columns: ["space_id"]
isOneToOne: false
      referencedRelation: "spaces"
      referencedColumns: ["id"]
    }
                  ]
                },"postings": {
                  Row: {
                    "amount": number,"currency": string,"id": string,"ledger_account_id": string,"transaction_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"currency": string,"id"?: string,"ledger_account_id": string,"transaction_id": string,"version"?: number
                  }
                  Update: {
                    "amount"?: number,"currency"?: string,"id"?: string,"ledger_account_id"?: string,"transaction_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "postings_currency_currencies_code_fk"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["ledger_account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["ledger_account_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["ledger_account_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_transaction_id_transactions_id_fk"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transaction_details"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_transaction_id_transactions_id_fk"
      columns: ["transaction_id"]
isOneToOne: false
      referencedRelation: "transactions"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"date_format": Database["public"]['Enums']["date_format"] | null,"display_currency": string,"display_name": string,"id": string,"language": Database["public"]['Enums']["language"] | null,"number_format": Database["public"]['Enums']["number_format"] | null,"upcoming_days": number,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"date_format"?: Database["public"]['Enums']["date_format"] | null,"display_currency"?: string,"display_name": string,"id": string,"language"?: Database["public"]['Enums']["language"] | null,"number_format"?: Database["public"]['Enums']["number_format"] | null,"upcoming_days"?: number,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"date_format"?: Database["public"]['Enums']["date_format"] | null,"display_currency"?: string,"display_name"?: string,"id"?: string,"language"?: Database["public"]['Enums']["language"] | null,"number_format"?: Database["public"]['Enums']["number_format"] | null,"upcoming_days"?: number,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_display_currency_currencies_code_fk"
      columns: ["display_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    }
                  ]
                },"recurring_transactions": {
                  Row: {
                    "account_id": string,"amount": number,"category_id": string | null,"created_at": string,"created_by": string,"done": number,"ends_on": string | null,"every": number,"gift": boolean,"id": string,"note": string | null,"paused": boolean,"space_id": string,"starts_on": string,"times": number | null,"title": string | null,"to_account_id": string | null,"to_amount": number | null,"type": Database["public"]['Enums']["transaction_type"],"unit": Database["public"]['Enums']["repeat_unit"],"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "account_id": string,"amount": number,"category_id"?: string | null,"created_at"?: string,"created_by": string,"done"?: number,"ends_on"?: string | null,"every": number,"gift"?: boolean,"id"?: string,"note"?: string | null,"paused"?: boolean,"space_id": string,"starts_on": string,"times"?: number | null,"title"?: string | null,"to_account_id"?: string | null,"to_amount"?: number | null,"type": Database["public"]['Enums']["transaction_type"],"unit": Database["public"]['Enums']["repeat_unit"],"version"?: number
                  }
                  Update: {
                    "account_id"?: string,"amount"?: number,"category_id"?: string | null,"created_at"?: string,"created_by"?: string,"done"?: number,"ends_on"?: string | null,"every"?: number,"gift"?: boolean,"id"?: string,"note"?: string | null,"paused"?: boolean,"space_id"?: string,"starts_on"?: string,"times"?: number | null,"title"?: string | null,"to_account_id"?: string | null,"to_amount"?: number | null,"type"?: Database["public"]['Enums']["transaction_type"],"unit"?: Database["public"]['Enums']["repeat_unit"],"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "recurring_transactions_account_id_ledger_accounts_id_fk"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_account_id_ledger_accounts_id_fk"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_account_id_ledger_accounts_id_fk"
      columns: ["account_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_category_id_ledger_accounts_id_fk"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_category_id_ledger_accounts_id_fk"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_category_id_ledger_accounts_id_fk"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_created_by_profiles_id_fk"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_space_id_spaces_id_fk"
      columns: ["space_id"]
isOneToOne: false
      referencedRelation: "spaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_to_account_id_ledger_accounts_id_fk"
      columns: ["to_account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_to_account_id_ledger_accounts_id_fk"
      columns: ["to_account_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recurring_transactions_to_account_id_ledger_accounts_id_fk"
      columns: ["to_account_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"space_members": {
                  Row: {
                    "created_at": string,"id": string,"space_id": string,"target_share": number,"user_id": string,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"space_id": string,"target_share"?: number,"user_id": string,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"space_id"?: string,"target_share"?: number,"user_id"?: string,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "space_members_space_id_spaces_id_fk"
      columns: ["space_id"]
isOneToOne: false
      referencedRelation: "spaces"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "space_members_user_id_profiles_id_fk"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"spaces": {
                  Row: {
                    "created_at": string,"id": string,"name": string | null,"private_owner": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name"?: string | null,"private_owner"?: string | null,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string | null,"private_owner"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "spaces_private_owner_profiles_id_fk"
      columns: ["private_owner"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"starter_categories": {
                  Row: {
                    "color": Database["public"]['Enums']["color"],"icon": string,"id": number,"kind": Database["public"]['Enums']["ledger_account_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "color": Database["public"]['Enums']["color"],"icon": string,"id": number,"kind": Database["public"]['Enums']["ledger_account_kind"]
                  }
                  Update: {
                    "color"?: Database["public"]['Enums']["color"],"icon"?: string,"id"?: number,"kind"?: Database["public"]['Enums']["ledger_account_kind"]
                  }
                  Relationships: [
                    
                  ]
                },"starter_category_names": {
                  Row: {
                    "language": Database["public"]['Enums']["language"],"name": string,"starter_category_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "language": Database["public"]['Enums']["language"],"name": string,"starter_category_id": number
                  }
                  Update: {
                    "language"?: Database["public"]['Enums']["language"],"name"?: string,"starter_category_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "starter_category_names_starter_category_id_starter_categories_i"
      columns: ["starter_category_id"]
isOneToOne: false
      referencedRelation: "starter_categories"
      referencedColumns: ["id"]
    }
                  ]
                },"transactions": {
                  Row: {
                    "created_at": string,"created_by": string,"date": string,"gift": boolean,"id": string,"note": string | null,"private_owner": string | null,"title": string | null,"version": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"created_by": string,"date": string,"gift"?: boolean,"id"?: string,"note"?: string | null,"private_owner"?: string | null,"title"?: string | null,"version"?: number
                  }
                  Update: {
                    "created_at"?: string,"created_by"?: string,"date"?: string,"gift"?: boolean,"id"?: string,"note"?: string | null,"private_owner"?: string | null,"title"?: string | null,"version"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "transactions_created_by_profiles_id_fk"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_private_owner_profiles_id_fk"
      columns: ["private_owner"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "accounts": {
                  Row: {
                    "archived": boolean | null,"balance": number | null,"color": Database["public"]['Enums']["color"] | null,"created_at": string | null,"currency": string | null,"has_transactions": boolean | null,"id": string | null,"kept_out_of_settling": boolean | null,"name": string | null,"opening_balance": number | null,"opening_date": string | null,"position": number | null,"space_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                           "archived"?: boolean | null,"balance"?: never,"color"?: Database["public"]['Enums']["color"] | null,"created_at"?: string | null,"currency"?: string | null,"has_transactions"?: never,"id"?: string | null,"kept_out_of_settling"?: boolean | null,"name"?: string | null,"opening_balance"?: never,"opening_date"?: never,"position"?: number | null,"space_id"?: string | null
                         }
                        Update: {
                           "archived"?: boolean | null,"balance"?: never,"color"?: Database["public"]['Enums']["color"] | null,"created_at"?: string | null,"currency"?: string | null,"has_transactions"?: never,"id"?: string | null,"kept_out_of_settling"?: boolean | null,"name"?: string | null,"opening_balance"?: never,"opening_date"?: never,"position"?: number | null,"space_id"?: string | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "ledger_accounts_currency_currencies_code_fk"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "ledger_accounts_space_id_spaces_id_fk"
      columns: ["space_id"]
isOneToOne: false
      referencedRelation: "spaces"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "built_in": Database["public"]['Enums']["built_in_category"] | null,"color": Database["public"]['Enums']["color"] | null,"created_at": string | null,"icon": string | null,"id": string | null,"kind": Database["public"]['Enums']["ledger_account_kind"] | null,"name": string | null,"parent_id": string | null,"space_id": string | null,"transaction_count": number | null
                  }
                  ComputedFields: never
                  Insert: {
                           "built_in"?: Database["public"]['Enums']["built_in_category"] | null,"color"?: Database["public"]['Enums']["color"] | null,"created_at"?: string | null,"icon"?: string | null,"id"?: string | null,"kind"?: Database["public"]['Enums']["ledger_account_kind"] | null,"name"?: string | null,"parent_id"?: string | null,"space_id"?: string | null,"transaction_count"?: never
                         }
                        Update: {
                           "built_in"?: Database["public"]['Enums']["built_in_category"] | null,"color"?: Database["public"]['Enums']["color"] | null,"created_at"?: string | null,"icon"?: string | null,"id"?: string | null,"kind"?: Database["public"]['Enums']["ledger_account_kind"] | null,"name"?: string | null,"parent_id"?: string | null,"space_id"?: string | null,"transaction_count"?: never
                         }
                        Relationships: [
                    {
      foreignKeyName: "ledger_accounts_parent_id_ledger_accounts_id_fk"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_accounts_parent_id_ledger_accounts_id_fk"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_accounts_parent_id_ledger_accounts_id_fk"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ledger_accounts_space_id_spaces_id_fk"
      columns: ["space_id"]
isOneToOne: false
      referencedRelation: "spaces"
      referencedColumns: ["id"]
    }
                  ]
                },"transaction_details": {
                  Row: {
                    "category_id": string | null,"contributor_amount": number | null,"contributor_currency": string | null,"contributor_id": string | null,"counterparty_id": string | null,"created_at": string | null,"created_by": string | null,"date": string | null,"debt_amount": number | null,"debt_currency": string | null,"from_account_id": string | null,"from_amount": number | null,"from_currency": string | null,"gift": boolean | null,"id": string | null,"note": string | null,"one_sided": boolean | null,"search_text": string | null,"space_ids": (string)[] | null,"title": string | null,"to_account_id": string | null,"to_amount": number | null,"to_currency": string | null,"type": Database["public"]['Enums']["transaction_type"] | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "postings_currency_currencies_code_fk"
      columns: ["contributor_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "postings_currency_currencies_code_fk"
      columns: ["debt_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "postings_currency_currencies_code_fk"
      columns: ["from_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "postings_currency_currencies_code_fk"
      columns: ["to_currency"]
isOneToOne: false
      referencedRelation: "currencies"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["contributor_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["counterparty_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["from_account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["to_account_id"]
isOneToOne: false
      referencedRelation: "accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["contributor_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["counterparty_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["from_account_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["to_account_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["contributor_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["counterparty_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["from_account_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "postings_ledger_account_id_ledger_accounts_id_fk"
      columns: ["to_account_id"]
isOneToOne: false
      referencedRelation: "ledger_accounts"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "transactions_created_by_profiles_id_fk"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "account_history":
{ Args: { "account_id": string }; Returns: {
              "action": Database["public"]['Enums']["activity_action"],
"changed_at": string,
"changed_by": string | null,
"id": number,
"new": Json | null,
"old": Json | null,
"row_id": string,
"space_id": string,
"table_name": string,
"version": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "activity"
        isOneToOne: false
        isSetofReturn: true
      } },
"add_built_in_categories":
{ Args: { "added_at": string,"space": string }; Returns: undefined
                           },
"add_transaction":
{ Args: { "account": string,"amount": number,"category": string,"contributor"?: string,"counterparty"?: string,"debt_currency"?: string,"gift"?: boolean,"note": string,"paid_in"?: string,"title": string,"to_account": string,"to_amount": number,"transaction_date": string,"transaction_id": string,"transaction_type": Database["public"]['Enums']["transaction_type"] }; Returns: undefined
                           },
"average_target_share":
{ Args: { "space": string }; Returns: number
                           },
"budget_history":
{ Args: { "budget_id": string }; Returns: {
              "action": Database["public"]['Enums']["activity_action"],
"changed_at": string,
"changed_by": string | null,
"id": number,
"new": Json | null,
"old": Json | null,
"row_id": string,
"space_id": string,
"table_name": string,
"version": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "activity"
        isOneToOne: false
        isSetofReturn: true
      } },
"budget_spending":
{ Args: { "budget_id": string }; Returns: {
              "amount": number,"currency": string,"spent_on": string
            }[]
                           },
"came_with_space":
{ Args: { "category": Omit<Database["public"]['Tables']["ledger_accounts"]['Row'], Database["public"]['Tables']["ledger_accounts"]['ComputedFields']> }; Returns: boolean
                           },
"can_change_transaction":
{ Args: { "transaction": string }; Returns: boolean
                           },
"changes_since":
{ Args: { "held_currencies": (string)[],"since": number }; Returns: Json
                           },
"check_gift":
{ Args: { "account": string,"gift": boolean,"to_account": string,"transaction_type": Database["public"]['Enums']["transaction_type"] }; Returns: undefined
                           },
"check_invite_code":
{ Args: { "event": Json }; Returns: Json
                           },
"check_opening_date":
{ Args: { "opening_date": string }; Returns: undefined
                           },
"check_transaction_date":
{ Args: { "transaction_date": string }; Returns: undefined
                           },
"create_account":
{ Args: { "account_color": Database["public"]['Enums']["color"],"account_currency": string,"account_name": string,"opening_amount": number,"opening_date": string,"space": string }; Returns: string
                           },
"create_category":
{ Args: { "category_color": Database["public"]['Enums']["color"],"category_icon": string,"category_kind": Database["public"]['Enums']["ledger_account_kind"],"category_name": string,"parent": string,"space": string }; Returns: string
                           },
"create_contributor":
{ Args: { "contributor_color": Database["public"]['Enums']["color"],"contributor_id"?: string,"contributor_name": string,"space": string }; Returns: string
                           },
"create_counterparty":
{ Args: { "counterparty_color": Database["public"]['Enums']["color"],"counterparty_id"?: string,"counterparty_name": string,"space": string }; Returns: string
                           },
"create_recurring_transaction":
{ Args: { "account": string,"amount": number,"category": string,"ends_on": string,"every": number,"gift"?: boolean,"note": string,"record_first": boolean,"starts_on": string,"times": number,"title": string,"to_account": string,"to_amount": number,"transaction_type": Database["public"]['Enums']["transaction_type"],"unit": Database["public"]['Enums']["repeat_unit"] }; Returns: string
                           },
"create_space":
{ Args: { "member_ids": (string)[],"space_name": string,"starter_language"?: Database["public"]['Enums']["language"] }; Returns: string
                           },
"current_version":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"delete_category":
{ Args: { "category_id": string,"move_to": string }; Returns: undefined
                           },
"delete_contributor":
{ Args: { "contributor_id": string }; Returns: undefined
                           },
"delete_counterparty":
{ Args: { "counterparty_id": string }; Returns: undefined
                           },
"delete_recurring_transaction":
{ Args: { "recurring_transaction_id": string }; Returns: undefined
                           },
"delete_transaction":
{ Args: { "transaction_id": string }; Returns: undefined
                           },
"is_opening_balance":
{ Args: { "transaction": string }; Returns: boolean
                           },
"is_space_member":
{ Args: { "space": string }; Returns: boolean
                           },
"latest_exchange_rates":
{ Args: Record<PropertyKey, never>; Returns: {
              "currency": string,"date": string,"rate": number,"stale": boolean
            }[]
                           },
"latest_today":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"lock_changeable_transaction":
{ Args: { "transaction": string }; Returns: undefined
                           },
"lock_due":
{ Args: { "occurrence": number,"recurring_transaction": string }; Returns: {
              "account_id": string,
"amount": number,
"category_id": string | null,
"created_at": string,
"created_by": string,
"done": number,
"ends_on": string | null,
"every": number,
"gift": boolean,
"id": string,
"note": string | null,
"paused": boolean,
"space_id": string,
"starts_on": string,
"times": number | null,
"title": string | null,
"to_account_id": string | null,
"to_amount": number | null,
"type": Database["public"]['Enums']["transaction_type"],
"unit": Database["public"]['Enums']["repeat_unit"],
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "recurring_transactions"
        isOneToOne: true
        isSetofReturn: false
      } },
"lock_rule":
{ Args: { "recurring_transaction": string }; Returns: {
              "account_id": string,
"amount": number,
"category_id": string | null,
"created_at": string,
"created_by": string,
"done": number,
"ends_on": string | null,
"every": number,
"gift": boolean,
"id": string,
"note": string | null,
"paused": boolean,
"space_id": string,
"starts_on": string,
"times": number | null,
"title": string | null,
"to_account_id": string | null,
"to_amount": number | null,
"type": Database["public"]['Enums']["transaction_type"],
"unit": Database["public"]['Enums']["repeat_unit"],
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "recurring_transactions"
        isOneToOne: true
        isSetofReturn: false
      } },
"lock_upcoming":
{ Args: { "occurrence": number,"recurring_transaction": string }; Returns: {
              "account_id": string,
"amount": number,
"category_id": string | null,
"created_at": string,
"created_by": string,
"done": number,
"ends_on": string | null,
"every": number,
"gift": boolean,
"id": string,
"note": string | null,
"paused": boolean,
"space_id": string,
"starts_on": string,
"times": number | null,
"title": string | null,
"to_account_id": string | null,
"to_amount": number | null,
"type": Database["public"]['Enums']["transaction_type"],
"unit": Database["public"]['Enums']["repeat_unit"],
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "recurring_transactions"
        isOneToOne: true
        isSetofReturn: false
      } },
"log_transaction":
{ Args: { "action": Database["public"]['Enums']["activity_action"],"new_snapshot": Json,"old_snapshot": Json,"space": string,"transaction": string }; Returns: undefined
                           },
"log_transaction_changes":
{ Args: { "action": Database["public"]['Enums']["activity_action"],"after": Json,"before": Json,"transaction": string }; Returns: undefined
                           },
"merged_snapshot":
{ Args: { "snapshots": (Json)[] }; Returns: Json
                           },
"move_on":
{ Args: { "how": Json,"rule": Omit<Database["public"]['Tables']["recurring_transactions"]['Row'], Database["public"]['Tables']["recurring_transactions"]['ComputedFields']> }; Returns: undefined
                           },
"my_space_ids":
{ Args: Record<PropertyKey, never>; Returns: string[]
                           },
"opening_balance_transaction":
{ Args: { "account": string }; Returns: string
                           },
"pause_recurring_transaction":
{ Args: { "recurring_transaction_id": string }; Returns: undefined
                           },
"record_exchange_rate_history_starts":
{ Args: { "rate_provider": string,"starts": Json }; Returns: undefined
                           },
"record_recurring_transaction":
{ Args: { "amount": number,"occurrence": number,"recurring_transaction_id": string,"to_amount": number,"transaction_date": string }; Returns: undefined
                           },
"recurring_transaction_history":
{ Args: { "recurring_transaction_id": string }; Returns: {
              "action": Database["public"]['Enums']["activity_action"],
"changed_at": string,
"changed_by": string | null,
"id": number,
"new": Json | null,
"old": Json | null,
"row_id": string,
"space_id": string,
"table_name": string,
"version": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "activity"
        isOneToOne: false
        isSetofReturn: true
      } },
"reorder_accounts":
{ Args: { "account_ids": (string)[] }; Returns: undefined
                           },
"restore_transaction":
{ Args: { "transaction_id": string }; Returns: undefined
                           },
"restored_ledger_account":
{ Args: { "posting": Json }; Returns: string
                           },
"resume_recurring_transaction":
{ Args: { "next_occurrence": number,"recurring_transaction_id": string,"seen_done": number }; Returns: undefined
                           },
"save_exchange_rates":
{ Args: { "rates": Json }; Returns: undefined
                           },
"schema_version":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"set_budget_exclusions":
{ Args: { "budget_ids": (string)[],"transaction_id": string }; Returns: undefined
                           },
"set_opening_balance":
{ Args: { "account": Omit<Database["public"]['Tables']["ledger_accounts"]['Row'], Database["public"]['Tables']["ledger_accounts"]['ComputedFields']>,"opening_amount": number,"opening_date": string }; Returns: undefined
                           },
"set_target_shares":
{ Args: { "people": (string)[],"shares": (number)[],"space": string }; Returns: undefined
                           },
"skip_recurring_transaction":
{ Args: { "occurrence": number,"recurring_transaction_id": string }; Returns: undefined
                           },
"snapshots_by_space":
{ Args: { "transaction": string }; Returns: Json
                           },
"spaces_touched":
{ Args: { "transaction": string }; Returns: string[]
                           },
"stored_exchange_rate_ranges":
{ Args: Record<PropertyKey, never>; Returns: {
              "currency": string,"first_date": string,"last_date": string
            }[]
                           },
"title_suggestions":
{ Args: Record<PropertyKey, never>; Returns: {
              "category_id": string | null,
"contributor_amount": number | null,
"contributor_currency": string | null,
"contributor_id": string | null,
"counterparty_id": string | null,
"created_at": string | null,
"created_by": string | null,
"date": string | null,
"debt_amount": number | null,
"debt_currency": string | null,
"from_account_id": string | null,
"from_amount": number | null,
"from_currency": string | null,
"gift": boolean | null,
"id": string | null,
"note": string | null,
"one_sided": boolean | null,
"search_text": string | null,
"space_ids": (string)[] | null,
"title": string | null,
"to_account_id": string | null,
"to_amount": number | null,
"to_currency": string | null,
"type": Database["public"]['Enums']["transaction_type"] | null
            }[]
                          SetofOptions: {
        from: "*"
        to: "transaction_details"
        isOneToOne: false
        isSetofReturn: true
      } },
"transaction_history":
{ Args: { "transaction_id": string }; Returns: {
              "action": Database["public"]['Enums']["activity_action"],
"changed_at": string,
"changed_by": string | null,
"id": number,
"new": Json | null,
"old": Json | null,
"row_id": string,
"space_id": string,
"table_name": string,
"version": number
            }[]
                          SetofOptions: {
        from: "*"
        to: "activity"
        isOneToOne: false
        isSetofReturn: true
      } },
"transaction_sides":
{ Args: { "account": string,"amount": number,"contributor"?: string,"debt_currency"?: string,"other_side": string,"paid_in"?: string,"to_account": string,"to_amount": number,"transaction_type": Database["public"]['Enums']["transaction_type"],"used_before": (string)[] }; Returns: {
              "side_account": string,"side_amount": number,"side_currency": string
            }[]
                           },
"transaction_snapshot":
{ Args: { "transaction": string }; Returns: Json
                           } |
{ Args: { "space": string,"transaction": string }; Returns: Json
                           },
"transaction_type":
{ Args: { "transaction": string }; Returns: Database["public"]['Enums']["transaction_type"]
                           },
"update_account":
{ Args: { "account_color": Database["public"]['Enums']["color"],"account_currency": string,"account_id": string,"account_name": string,"opening_amount": number,"opening_date": string }; Returns: undefined
                           },
"update_category":
{ Args: { "category_color": Database["public"]['Enums']["color"],"category_icon": string,"category_id": string,"category_kind": Database["public"]['Enums']["ledger_account_kind"],"category_name": string,"parent": string }; Returns: undefined
                           },
"update_contributor":
{ Args: { "contributor_color": Database["public"]['Enums']["color"],"contributor_id": string,"contributor_name": string }; Returns: undefined
                           },
"update_counterparty":
{ Args: { "counterparty_color": Database["public"]['Enums']["color"],"counterparty_id": string,"counterparty_name": string }; Returns: undefined
                           },
"update_recurring_transaction":
{ Args: { "account": string,"amount": number,"category": string,"ends_on": string,"every": number,"gift"?: boolean,"note": string,"recurring_transaction_id": string,"restart": boolean,"seen_done": number,"starts_on": string,"times": number,"title": string,"to_account": string,"to_amount": number,"transaction_type": Database["public"]['Enums']["transaction_type"],"unit": Database["public"]['Enums']["repeat_unit"] }; Returns: undefined
                           },
"update_transaction":
{ Args: { "account": string,"amount": number,"category": string,"contributor"?: string,"counterparty"?: string,"debt_currency"?: string,"gift"?: boolean,"note": string,"paid_in"?: string,"title": string,"to_account": string,"to_amount": number,"transaction_date": string,"transaction_id": string,"transaction_type": Database["public"]['Enums']["transaction_type"] }; Returns: undefined
                           },
"usable_account":
{ Args: { "account": string,"used_before": (string)[] }; Returns: {
              "archived": boolean,
"built_in": Database["public"]['Enums']["built_in_category"] | null,
"color": Database["public"]['Enums']["color"] | null,
"created_at": string,
"currency": string | null,
"icon": string | null,
"id": string,
"kept_out_of_settling": boolean,
"kind": Database["public"]['Enums']["ledger_account_kind"],
"name": string | null,
"parent_id": string | null,
"position": number,
"space_id": string,
"target_share": number | null,
"version": number
            }
                          SetofOptions: {
        from: "*"
        to: "ledger_accounts"
        isOneToOne: true
        isSetofReturn: false
      } },
"uses_counterparty":
{ Args: { "transaction_type": Database["public"]['Enums']["transaction_type"] }; Returns: boolean
                           },
"write_postings":
{ Args: { "account": string,"amount": number,"contributor"?: string,"debt_currency"?: string,"other_side": string,"paid_in"?: string,"to_account": string,"to_amount": number,"transaction": string,"transaction_type": Database["public"]['Enums']["transaction_type"],"used_before": (string)[] }; Returns: undefined
                           }
          }
          Enums: {
            "activity_action": "insert"|"update"|"delete"|"restore","built_in_category": "debts_forgiven"|"debts_forgiven_to_you","color": "red"|"orange"|"amber"|"lime"|"green"|"teal"|"cyan"|"blue"|"indigo"|"violet"|"pink"|"slate","date_format": "day_month_year"|"month_day_year"|"year_month_day","language": "en"|"es-419"|"pt-BR","ledger_account_kind": "account"|"expense"|"income"|"opening_balance"|"counterparty"|"contributor","number_format": "comma_period"|"period_comma"|"space_comma"|"apostrophe_period","repeat_unit": "day"|"week"|"month"|"year","transaction_type": "expense"|"refund"|"income"|"transfer"|"given"|"received"|"forgave"|"forgiven"|"chipped_in"|"paid_by"|"given_back"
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
  "public": {
          Enums: {
            "activity_action": ["insert", "update", "delete", "restore"],"built_in_category": ["debts_forgiven", "debts_forgiven_to_you"],"color": ["red", "orange", "amber", "lime", "green", "teal", "cyan", "blue", "indigo", "violet", "pink", "slate"],"date_format": ["day_month_year", "month_day_year", "year_month_day"],"language": ["en", "es-419", "pt-BR"],"ledger_account_kind": ["account", "expense", "income", "opening_balance", "counterparty", "contributor"],"number_format": ["comma_period", "period_comma", "space_comma", "apostrophe_period"],"repeat_unit": ["day", "week", "month", "year"],"transaction_type": ["expense", "refund", "income", "transfer", "given", "received", "forgave", "forgiven", "chipped_in", "paid_by", "given_back"]
          }
        }
} as const
