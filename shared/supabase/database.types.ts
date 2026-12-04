export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      aceites: {
        Row: {
          aceito_em: string | null
          cancelado_em: string | null
          created_at: string
          criado_por: string | null
          documento_id: string
          documento_tipo: string
          expira_em: string
          hash_aceite: string | null
          hash_documento: string
          id: string
          ip: string | null
          nome_conferido: string | null
          nome_esperado: string
          org_id: string | null
          parte: string
          recusado_em: string | null
          texto: string
          token_hash: string
          user_agent: string | null
          usuario_id: string | null
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string | null
          cancelado_em?: string | null
          created_at?: string
          criado_por?: string | null
          documento_id: string
          documento_tipo: string
          expira_em?: string
          hash_aceite?: string | null
          hash_documento: string
          id?: string
          ip?: string | null
          nome_conferido?: string | null
          nome_esperado: string
          org_id?: string | null
          parte: string
          recusado_em?: string | null
          texto: string
          token_hash: string
          user_agent?: string | null
          usuario_id?: string | null
        }
        Update: {
          aceito_em?: string | null
          cancelado_em?: string | null
          created_at?: string
          criado_por?: string | null
          documento_id?: string
          documento_tipo?: string
          expira_em?: string
          hash_aceite?: string | null
          hash_documento?: string
          id?: string
          ip?: string | null
          nome_conferido?: string | null
          nome_esperado?: string
          org_id?: string | null
          parte?: string
          recusado_em?: string | null
          texto?: string
          token_hash?: string
          user_agent?: string | null
          usuario_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "aceites_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aceites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_users: {
        Row: {
          created_at: string | null
          email: string
          email_verified: boolean | null
          full_name: string | null
          id: string
          is_active: boolean | null
          last_activity: string | null
          last_login: string | null
          password_hash: string
          permissions: Json | null
          role: string | null
          two_factor_enabled: boolean | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          email_verified?: boolean | null
          full_name?: string | null
          id?: string
          is_active?: boolean | null
          last_activity?: string | null
          last_login?: string | null
          password_hash?: string
          permissions?: Json | null
          role?: string | null
          two_factor_enabled?: boolean | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          email_verified?: boolean | null
          full_name?: string | null
          id?: string
          is_active?: boolean | null
          last_activity?: string | null
          last_login?: string | null
          password_hash?: string
          permissions?: Json | null
          role?: string | null
          two_factor_enabled?: boolean | null
          updated_at?: string | null
        }
        Relationships: []
      }
      alertas_admin: {
        Row: {
          created_at: string
          id: string
          imovel_id: string | null
          mensagem: string | null
          resolvido: boolean
          resolvido_em: string | null
          solicitacao_id: string | null
          tipo: string
          titulo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          imovel_id?: string | null
          mensagem?: string | null
          resolvido?: boolean
          resolvido_em?: string | null
          solicitacao_id?: string | null
          tipo: string
          titulo: string
        }
        Update: {
          created_at?: string
          id?: string
          imovel_id?: string | null
          mensagem?: string | null
          resolvido?: boolean
          resolvido_em?: string | null
          solicitacao_id?: string | null
          tipo?: string
          titulo?: string
        }
        Relationships: [
          {
            foreignKeyName: "alertas_admin_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_admin_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      assinaturas: {
        Row: {
          cancelado_em: string | null
          corretor_id: string | null
          created_at: string | null
          gateway_id: string | null
          id: string
          mp_checkout_url: string | null
          mp_status: string | null
          mp_subscription_id: string | null
          org_id: string | null
          periodo_fim: string | null
          periodo_inicio: string | null
          plano: string
          status: string | null
          updated_at: string | null
          valor: number | null
          valor_mensal: number | null
        }
        ComputedFields: never
        Insert: {
          cancelado_em?: string | null
          corretor_id?: string | null
          created_at?: string | null
          gateway_id?: string | null
          id?: string
          mp_checkout_url?: string | null
          mp_status?: string | null
          mp_subscription_id?: string | null
          org_id?: string | null
          periodo_fim?: string | null
          periodo_inicio?: string | null
          plano?: string
          status?: string | null
          updated_at?: string | null
          valor?: number | null
          valor_mensal?: number | null
        }
        Update: {
          cancelado_em?: string | null
          corretor_id?: string | null
          created_at?: string | null
          gateway_id?: string | null
          id?: string
          mp_checkout_url?: string | null
          mp_status?: string | null
          mp_subscription_id?: string | null
          org_id?: string | null
          periodo_fim?: string | null
          periodo_inicio?: string | null
          plano?: string
          status?: string | null
          updated_at?: string | null
          valor?: number | null
          valor_mensal?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "assinaturas_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: true
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "assinaturas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          created_at: string | null
          details: Json | null
          entity_id: string | null
          entity_type: string
          id: string
          performed_by: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          id?: string
          performed_by?: string | null
        }
        Update: {
          action?: string
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          id?: string
          performed_by?: string | null
        }
        Relationships: []
      }
      avaliacoes: {
        Row: {
          anonima: boolean | null
          avaliado_id: string | null
          avaliador_id: string | null
          comentario: string | null
          created_at: string | null
          id: string
          negociacao_id: string | null
          nota_agilidade: number | null
          nota_comprometimento: number | null
          nota_comunicacao: number | null
          nota_final: number | null
          nota_organizacao: number | null
          nota_profissionalismo: number | null
          v0_criteria_raw: Json | null
          v0_review_id: string | null
        }
        ComputedFields: never
        Insert: {
          anonima?: boolean | null
          avaliado_id?: string | null
          avaliador_id?: string | null
          comentario?: string | null
          created_at?: string | null
          id?: string
          negociacao_id?: string | null
          nota_agilidade?: number | null
          nota_comprometimento?: number | null
          nota_comunicacao?: number | null
          nota_final?: number | null
          nota_organizacao?: number | null
          nota_profissionalismo?: number | null
          v0_criteria_raw?: Json | null
          v0_review_id?: string | null
        }
        Update: {
          anonima?: boolean | null
          avaliado_id?: string | null
          avaliador_id?: string | null
          comentario?: string | null
          created_at?: string | null
          id?: string
          negociacao_id?: string | null
          nota_agilidade?: number | null
          nota_comprometimento?: number | null
          nota_comunicacao?: number | null
          nota_final?: number | null
          nota_organizacao?: number | null
          nota_profissionalismo?: number | null
          v0_criteria_raw?: Json | null
          v0_review_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "avaliacoes_avaliado_id_fkey"
            columns: ["avaliado_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_avaliador_id_fkey"
            columns: ["avaliador_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      avaliacoes_cliente: {
        Row: {
          comentario: string | null
          corretor_id: string
          created_at: string
          id: string
          imovel_id: string | null
          nota: number | null
          org_id: string | null
          origem: string
          parceria_id: string | null
          respondida_em: string | null
          solicitacao_id: string | null
          token: string
        }
        ComputedFields: never
        Insert: {
          comentario?: string | null
          corretor_id: string
          created_at?: string
          id?: string
          imovel_id?: string | null
          nota?: number | null
          org_id?: string | null
          origem: string
          parceria_id?: string | null
          respondida_em?: string | null
          solicitacao_id?: string | null
          token?: string
        }
        Update: {
          comentario?: string | null
          corretor_id?: string
          created_at?: string
          id?: string
          imovel_id?: string | null
          nota?: number | null
          org_id?: string | null
          origem?: string
          parceria_id?: string | null
          respondida_em?: string | null
          solicitacao_id?: string | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "avaliacoes_cliente_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_cliente_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_cliente_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_cliente_parceria_id_fkey"
            columns: ["parceria_id"]
            isOneToOne: false
            referencedRelation: "parcerias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "avaliacoes_cliente_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      bid_opcoes: {
        Row: {
          ativo: boolean
          categoria: string
          corretor_id: string | null
          created_at: string
          id: string
          label: string
          ordem: number
          org_id: string | null
          sistema: boolean
          valor: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          categoria: string
          corretor_id?: string | null
          created_at?: string
          id?: string
          label: string
          ordem?: number
          org_id?: string | null
          sistema?: boolean
          valor: string
        }
        Update: {
          ativo?: boolean
          categoria?: string
          corretor_id?: string | null
          created_at?: string
          id?: string
          label?: string
          ordem?: number
          org_id?: string | null
          sistema?: boolean
          valor?: string
        }
        Relationships: [
          {
            foreignKeyName: "bid_opcoes_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bid_opcoes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      blocked_users: {
        Row: {
          blocked_phone: string
          blocker_phone: string
          created_at: string | null
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_phone: string
          blocker_phone: string
          created_at?: string | null
          id?: string
          reason?: string | null
        }
        Update: {
          blocked_phone?: string
          blocker_phone?: string
          created_at?: string | null
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      chamado_historico: {
        Row: {
          autor: string
          autor_nome: string | null
          chamado_id: string
          comentario: string | null
          created_at: string
          id: string
          status_anterior: string | null
          status_novo: string
        }
        ComputedFields: never
        Insert: {
          autor?: string
          autor_nome?: string | null
          chamado_id: string
          comentario?: string | null
          created_at?: string
          id?: string
          status_anterior?: string | null
          status_novo: string
        }
        Update: {
          autor?: string
          autor_nome?: string | null
          chamado_id?: string
          comentario?: string | null
          created_at?: string
          id?: string
          status_anterior?: string | null
          status_novo?: string
        }
        Relationships: [
          {
            foreignKeyName: "chamado_historico_chamado_id_fkey"
            columns: ["chamado_id"]
            isOneToOne: false
            referencedRelation: "chamados"
            referencedColumns: ["id"]
          },
        ]
      }
      chamados: {
        Row: {
          aberto_por: string
          aberto_por_nome: string | null
          aprovado_corretor_em: string | null
          aprovado_proprietario_em: string | null
          categoria: string
          comentario_recusa: string | null
          concluido_em: string | null
          contrato_id: string
          corretor_id: string
          created_at: string
          descricao: string
          id: string
          midia_urls: string[] | null
          org_id: string | null
          proprietario_token: string | null
          status: string
          titulo: string
          updated_at: string
          urgencia: string
        }
        ComputedFields: never
        Insert: {
          aberto_por?: string
          aberto_por_nome?: string | null
          aprovado_corretor_em?: string | null
          aprovado_proprietario_em?: string | null
          categoria?: string
          comentario_recusa?: string | null
          concluido_em?: string | null
          contrato_id: string
          corretor_id: string
          created_at?: string
          descricao: string
          id?: string
          midia_urls?: string[] | null
          org_id?: string | null
          proprietario_token?: string | null
          status?: string
          titulo: string
          updated_at?: string
          urgencia?: string
        }
        Update: {
          aberto_por?: string
          aberto_por_nome?: string | null
          aprovado_corretor_em?: string | null
          aprovado_proprietario_em?: string | null
          categoria?: string
          comentario_recusa?: string | null
          concluido_em?: string | null
          contrato_id?: string
          corretor_id?: string
          created_at?: string
          descricao?: string
          id?: string
          midia_urls?: string[] | null
          org_id?: string | null
          proprietario_token?: string | null
          status?: string
          titulo?: string
          updated_at?: string
          urgencia?: string
        }
        Relationships: [
          {
            foreignKeyName: "chamados_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chamados_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chamados_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          active: boolean | null
          created_at: string | null
          created_by: string | null
          id: string
          name: string
          slug: string | null
          state: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          name: string
          slug?: string | null
          state: string
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          name?: string
          slug?: string | null
          state?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      comissoes: {
        Row: {
          cancelada_em: string | null
          captador_id: string | null
          chave_negocio: string
          conferida_em: string | null
          conferida_por: string | null
          created_at: string
          id: string
          imovel_id: string | null
          lado: string | null
          negociacao_id: string | null
          org_id: string
          paga_em: string | null
          parceria_id: string | null
          pendencia: string | null
          percentual: number | null
          percentual_lado: number
          regra: NonNullable<Json>
          status: string
          updated_at: string
          valor_honorarios: number | null
          valor_lado: number | null
          valor_negocio: number | null
          valor_origem: string | null
          valor_outro_lado: number | null
          vendedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          cancelada_em?: string | null
          captador_id?: string | null
          chave_negocio: string
          conferida_em?: string | null
          conferida_por?: string | null
          created_at?: string
          id?: string
          imovel_id?: string | null
          lado?: string | null
          negociacao_id?: string | null
          org_id: string
          paga_em?: string | null
          parceria_id?: string | null
          pendencia?: string | null
          percentual?: number | null
          percentual_lado?: number
          regra: NonNullable<Json>
          status?: string
          updated_at?: string
          valor_honorarios?: number | null
          valor_lado?: number | null
          valor_negocio?: number | null
          valor_origem?: string | null
          valor_outro_lado?: number | null
          vendedor_id?: string | null
        }
        Update: {
          cancelada_em?: string | null
          captador_id?: string | null
          chave_negocio?: string
          conferida_em?: string | null
          conferida_por?: string | null
          created_at?: string
          id?: string
          imovel_id?: string | null
          lado?: string | null
          negociacao_id?: string | null
          org_id?: string
          paga_em?: string | null
          parceria_id?: string | null
          pendencia?: string | null
          percentual?: number | null
          percentual_lado?: number
          regra?: NonNullable<Json>
          status?: string
          updated_at?: string
          valor_honorarios?: number | null
          valor_lado?: number | null
          valor_negocio?: number | null
          valor_origem?: string | null
          valor_outro_lado?: number | null
          vendedor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "comissoes_captador_id_fkey"
            columns: ["captador_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_conferida_por_fkey"
            columns: ["conferida_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_parceria_id_fkey"
            columns: ["parceria_id"]
            isOneToOne: false
            referencedRelation: "parcerias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_vendedor_id_fkey"
            columns: ["vendedor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
        ]
      }
      comissoes_partes: {
        Row: {
          comissao_id: string
          corretor_id: string | null
          id: string
          org_id: string
          papel: string
          percentual: number
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          comissao_id: string
          corretor_id?: string | null
          id?: string
          org_id: string
          papel: string
          percentual: number
          valor?: number | null
        }
        Update: {
          comissao_id?: string
          corretor_id?: string | null
          id?: string
          org_id?: string
          papel?: string
          percentual?: number
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "comissoes_partes_comissao_id_fkey"
            columns: ["comissao_id"]
            isOneToOne: false
            referencedRelation: "comissoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_partes_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comissoes_partes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      contas_financeiras: {
        Row: {
          ativa: boolean
          created_at: string
          id: string
          nome: string
          org_id: string
          principal: boolean
          saldo_inicial: number
          saldo_inicial_em: string
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          created_at?: string
          id?: string
          nome: string
          org_id: string
          principal?: boolean
          saldo_inicial?: number
          saldo_inicial_em?: string
          tipo?: string
          updated_at?: string
        }
        Update: {
          ativa?: boolean
          created_at?: string
          id?: string
          nome?: string
          org_id?: string
          principal?: boolean
          saldo_inicial?: number
          saldo_inicial_em?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contas_financeiras_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      contrato_encargos: {
        Row: {
          ativo: boolean
          contrato_id: string
          corretor_id: string
          created_at: string
          descricao: string | null
          id: string
          org_id: string | null
          percentual: number | null
          reajustavel: boolean
          tipo: string
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          contrato_id: string
          corretor_id: string
          created_at?: string
          descricao?: string | null
          id?: string
          org_id?: string | null
          percentual?: number | null
          reajustavel?: boolean
          tipo?: string
          updated_at?: string
          valor?: number
        }
        Update: {
          ativo?: boolean
          contrato_id?: string
          corretor_id?: string
          created_at?: string
          descricao?: string | null
          id?: string
          org_id?: string | null
          percentual?: number | null
          reajustavel?: boolean
          tipo?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "contrato_encargos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_encargos_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_encargos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      contrato_parcelas: {
        Row: {
          competencia: string
          contrato_id: string
          corretor_id: string
          created_at: string
          data_pagamento: string | null
          data_vencimento: string | null
          id: string
          numero_parcela: number | null
          observacao: string | null
          org_id: string | null
          saldo_devedor: number | null
          status: string
          tipo: string
          total_parcelas: number | null
          valor: number
          valor_desconto: number
          valor_juros: number
          valor_multa: number
          valor_pago: number | null
          valor_principal: number | null
        }
        ComputedFields: never
        Insert: {
          competencia: string
          contrato_id: string
          corretor_id: string
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string | null
          id?: string
          numero_parcela?: number | null
          observacao?: string | null
          org_id?: string | null
          saldo_devedor?: number | null
          status?: string
          tipo?: string
          total_parcelas?: number | null
          valor: number
          valor_desconto?: number
          valor_juros?: number
          valor_multa?: number
          valor_pago?: number | null
          valor_principal?: number | null
        }
        Update: {
          competencia?: string
          contrato_id?: string
          corretor_id?: string
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string | null
          id?: string
          numero_parcela?: number | null
          observacao?: string | null
          org_id?: string | null
          saldo_devedor?: number | null
          status?: string
          tipo?: string
          total_parcelas?: number | null
          valor?: number
          valor_desconto?: number
          valor_juros?: number
          valor_multa?: number
          valor_pago?: number | null
          valor_principal?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "contrato_parcelas_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_parcelas_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_parcelas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      contrato_reajustes: {
        Row: {
          aplicado_em: string | null
          competencia: string
          contrato_id: string
          corretor_id: string
          created_at: string
          id: string
          indice: string
          notificado_em: string | null
          org_id: string | null
          percentual: number
          valor_anterior: number
          valor_novo: number
        }
        ComputedFields: never
        Insert: {
          aplicado_em?: string | null
          competencia: string
          contrato_id: string
          corretor_id: string
          created_at?: string
          id?: string
          indice: string
          notificado_em?: string | null
          org_id?: string | null
          percentual: number
          valor_anterior: number
          valor_novo: number
        }
        Update: {
          aplicado_em?: string | null
          competencia?: string
          contrato_id?: string
          corretor_id?: string
          created_at?: string
          id?: string
          indice?: string
          notificado_em?: string | null
          org_id?: string | null
          percentual?: number
          valor_anterior?: number
          valor_novo?: number
        }
        Relationships: [
          {
            foreignKeyName: "contrato_reajustes_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_reajustes_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contrato_reajustes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      contratos: {
        Row: {
          arquivo_url: string | null
          cliente_cpf_cnpj: string | null
          cliente_email: string | null
          cliente_nome: string
          cliente_whatsapp: string | null
          corretor_id: string
          created_at: string
          data_assinatura: string | null
          data_fim: string | null
          data_inicio: string | null
          dia_vencimento: number | null
          forma_pagamento: string | null
          garantia: string | null
          id: string
          imovel_id: string | null
          indice_reajuste: string | null
          observacoes: string | null
          org_id: string | null
          parceria_id: string | null
          percentual_comissao: number | null
          pessoa_id: string | null
          portal_token: string | null
          proprietario_email: string | null
          proprietario_nome: string | null
          proprietario_phone: string | null
          status: string
          tipo: string
          updated_at: string
          valor_aluguel: number | null
          valor_comissao: number | null
          valor_contrato: number
        }
        ComputedFields: never
        Insert: {
          arquivo_url?: string | null
          cliente_cpf_cnpj?: string | null
          cliente_email?: string | null
          cliente_nome: string
          cliente_whatsapp?: string | null
          corretor_id: string
          created_at?: string
          data_assinatura?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          dia_vencimento?: number | null
          forma_pagamento?: string | null
          garantia?: string | null
          id?: string
          imovel_id?: string | null
          indice_reajuste?: string | null
          observacoes?: string | null
          org_id?: string | null
          parceria_id?: string | null
          percentual_comissao?: number | null
          pessoa_id?: string | null
          portal_token?: string | null
          proprietario_email?: string | null
          proprietario_nome?: string | null
          proprietario_phone?: string | null
          status?: string
          tipo: string
          updated_at?: string
          valor_aluguel?: number | null
          valor_comissao?: number | null
          valor_contrato: number
        }
        Update: {
          arquivo_url?: string | null
          cliente_cpf_cnpj?: string | null
          cliente_email?: string | null
          cliente_nome?: string
          cliente_whatsapp?: string | null
          corretor_id?: string
          created_at?: string
          data_assinatura?: string | null
          data_fim?: string | null
          data_inicio?: string | null
          dia_vencimento?: number | null
          forma_pagamento?: string | null
          garantia?: string | null
          id?: string
          imovel_id?: string | null
          indice_reajuste?: string | null
          observacoes?: string | null
          org_id?: string | null
          parceria_id?: string | null
          percentual_comissao?: number | null
          pessoa_id?: string | null
          portal_token?: string | null
          proprietario_email?: string | null
          proprietario_nome?: string | null
          proprietario_phone?: string | null
          status?: string
          tipo?: string
          updated_at?: string
          valor_aluguel?: number | null
          valor_comissao?: number | null
          valor_contrato?: number
        }
        Relationships: [
          {
            foreignKeyName: "contratos_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_parceria_id_fkey"
            columns: ["parceria_id"]
            isOneToOne: false
            referencedRelation: "parcerias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contratos_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
        ]
      }
      convites: {
        Row: {
          aceito_em: string | null
          aceito_por: string | null
          cancelado_em: string | null
          created_at: string
          criado_por: string
          email: string
          expira_em: string
          id: string
          org_id: string
          papel: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          aceito_em?: string | null
          aceito_por?: string | null
          cancelado_em?: string | null
          created_at?: string
          criado_por: string
          email: string
          expira_em?: string
          id?: string
          org_id: string
          papel: string
          token_hash: string
        }
        Update: {
          aceito_em?: string | null
          aceito_por?: string | null
          cancelado_em?: string | null
          created_at?: string
          criado_por?: string
          email?: string
          expira_em?: string
          id?: string
          org_id?: string
          papel?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "convites_aceito_por_fkey"
            columns: ["aceito_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "convites_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "convites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      corretor_strikes: {
        Row: {
          corretor_id: string
          created_at: string
          id: string
          imovel_id: string | null
          motivo: string
          org_id: string | null
          registrado_por: string | null
        }
        ComputedFields: never
        Insert: {
          corretor_id: string
          created_at?: string
          id?: string
          imovel_id?: string | null
          motivo: string
          org_id?: string | null
          registrado_por?: string | null
        }
        Update: {
          corretor_id?: string
          created_at?: string
          id?: string
          imovel_id?: string | null
          motivo?: string
          org_id?: string | null
          registrado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "corretor_strikes_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corretor_strikes_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "corretor_strikes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      corretores: {
        Row: {
          areas_atuacao: NonNullable<Json>
          avatar_url: string | null
          bairros_atuacao: string[] | null
          bio: string | null
          city: string | null
          created_at: string | null
          creci: string | null
          creci_estado: string | null
          creci_status: string | null
          creci_tipo: string | null
          creci_validado_em: string | null
          deals_closed: number | null
          email: string
          facebook: string | null
          full_name: string
          id: string
          imobiliaria_nome: string | null
          instagram: string | null
          is_active: boolean | null
          leads_bloqueados_ate: string | null
          linkedin: string | null
          nome: string | null
          nota_media: number | null
          partnership_score: number | null
          phone: string | null
          plano: string | null
          plano_ativo_desde: string | null
          role: string | null
          score: number
          score_a: number | null
          score_calculado_em: string | null
          score_q: number | null
          score_v: number | null
          site_ativo: boolean | null
          site_boas_vindas: string | null
          site_modelo: string | null
          site_slug_custom: string | null
          slug: string
          status_financeiro: string
          strike_em: string | null
          strikes: number
          tipo_imovel_foco: string | null
          total_avaliacoes: number | null
          updated_at: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          areas_atuacao?: NonNullable<Json>
          avatar_url?: string | null
          bairros_atuacao?: string[] | null
          bio?: string | null
          city?: string | null
          created_at?: string | null
          creci?: string | null
          creci_estado?: string | null
          creci_status?: string | null
          creci_tipo?: string | null
          creci_validado_em?: string | null
          deals_closed?: number | null
          email: string
          facebook?: string | null
          full_name: string
          id?: string
          imobiliaria_nome?: string | null
          instagram?: string | null
          is_active?: boolean | null
          leads_bloqueados_ate?: string | null
          linkedin?: string | null
          nome?: string | null
          nota_media?: number | null
          partnership_score?: number | null
          phone?: string | null
          plano?: string | null
          plano_ativo_desde?: string | null
          role?: string | null
          score?: number
          score_a?: number | null
          score_calculado_em?: string | null
          score_q?: number | null
          score_v?: number | null
          site_ativo?: boolean | null
          site_boas_vindas?: string | null
          site_modelo?: string | null
          site_slug_custom?: string | null
          slug: string
          status_financeiro?: string
          strike_em?: string | null
          strikes?: number
          tipo_imovel_foco?: string | null
          total_avaliacoes?: number | null
          updated_at?: string | null
          whatsapp?: string | null
        }
        Update: {
          areas_atuacao?: NonNullable<Json>
          avatar_url?: string | null
          bairros_atuacao?: string[] | null
          bio?: string | null
          city?: string | null
          created_at?: string | null
          creci?: string | null
          creci_estado?: string | null
          creci_status?: string | null
          creci_tipo?: string | null
          creci_validado_em?: string | null
          deals_closed?: number | null
          email?: string
          facebook?: string | null
          full_name?: string
          id?: string
          imobiliaria_nome?: string | null
          instagram?: string | null
          is_active?: boolean | null
          leads_bloqueados_ate?: string | null
          linkedin?: string | null
          nome?: string | null
          nota_media?: number | null
          partnership_score?: number | null
          phone?: string | null
          plano?: string | null
          plano_ativo_desde?: string | null
          role?: string | null
          score?: number
          score_a?: number | null
          score_calculado_em?: string | null
          score_q?: number | null
          score_v?: number | null
          site_ativo?: boolean | null
          site_boas_vindas?: string | null
          site_modelo?: string | null
          site_slug_custom?: string | null
          slug?: string
          status_financeiro?: string
          strike_em?: string | null
          strikes?: number
          tipo_imovel_foco?: string | null
          total_avaliacoes?: number | null
          updated_at?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      documentos: {
        Row: {
          caminho: string
          contrato_id: string | null
          created_at: string
          enviado_por: string
          hash_sha256: string
          id: string
          mime: string
          negociacao_id: string | null
          nome_original: string
          org_id: string
          parceria_id: string | null
          removido_em: string | null
          removido_por: string | null
          tamanho: number
          tipo: string
        }
        ComputedFields: never
        Insert: {
          caminho: string
          contrato_id?: string | null
          created_at?: string
          enviado_por?: string
          hash_sha256: string
          id?: string
          mime: string
          negociacao_id?: string | null
          nome_original: string
          org_id: string
          parceria_id?: string | null
          removido_em?: string | null
          removido_por?: string | null
          tamanho: number
          tipo: string
        }
        Update: {
          caminho?: string
          contrato_id?: string | null
          created_at?: string
          enviado_por?: string
          hash_sha256?: string
          id?: string
          mime?: string
          negociacao_id?: string | null
          nome_original?: string
          org_id?: string
          parceria_id?: string | null
          removido_em?: string | null
          removido_por?: string | null
          tamanho?: number
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "documentos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_enviado_por_fkey"
            columns: ["enviado_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_parceria_id_fkey"
            columns: ["parceria_id"]
            isOneToOne: false
            referencedRelation: "parcerias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documentos_removido_por_fkey"
            columns: ["removido_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
        ]
      }
      eventos_entregas: {
        Row: {
          consumidor: string
          created_at: string
          erro: string | null
          evento_id: string
          id: string
          status: string
          tentativas: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consumidor: string
          created_at?: string
          erro?: string | null
          evento_id: string
          id?: string
          status?: string
          tentativas?: number
          updated_at?: string
        }
        Update: {
          consumidor?: string
          created_at?: string
          erro?: string | null
          evento_id?: string
          id?: string
          status?: string
          tentativas?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "eventos_entregas_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "eventos_outbox"
            referencedColumns: ["id"]
          },
        ]
      }
      eventos_erros_publicacao: {
        Row: {
          agregado: string | null
          agregado_id: string | null
          created_at: string
          erro: string | null
          id: string
          tipo: string
        }
        ComputedFields: never
        Insert: {
          agregado?: string | null
          agregado_id?: string | null
          created_at?: string
          erro?: string | null
          id?: string
          tipo: string
        }
        Update: {
          agregado?: string | null
          agregado_id?: string | null
          created_at?: string
          erro?: string | null
          id?: string
          tipo?: string
        }
        Relationships: []
      }
      eventos_outbox: {
        Row: {
          agregado: string
          agregado_id: string | null
          chave_idempotencia: string
          created_at: string
          id: string
          org_id: string | null
          origem: string
          payload: NonNullable<Json>
          processado_em: string | null
          proxima_tentativa_em: string
          status: string
          tentativas: number
          tipo: string
          ultimo_erro: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agregado: string
          agregado_id?: string | null
          chave_idempotencia: string
          created_at?: string
          id?: string
          org_id?: string | null
          origem?: string
          payload?: NonNullable<Json>
          processado_em?: string | null
          proxima_tentativa_em?: string
          status?: string
          tentativas?: number
          tipo: string
          ultimo_erro?: string | null
          updated_at?: string
        }
        Update: {
          agregado?: string
          agregado_id?: string | null
          chave_idempotencia?: string
          created_at?: string
          id?: string
          org_id?: string | null
          origem?: string
          payload?: NonNullable<Json>
          processado_em?: string | null
          proxima_tentativa_em?: string
          status?: string
          tentativas?: number
          tipo?: string
          ultimo_erro?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "eventos_outbox_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      fichas_cadastrais: {
        Row: {
          cep: string | null
          corretor_id: string | null
          cpf: string | null
          created_at: string | null
          data_nascimento: string | null
          email: string | null
          email_pre: string | null
          endereco_atual: string | null
          enviado_em: string | null
          estado_civil: string | null
          id: string
          imovel_id: string | null
          negociacao_id: string | null
          nome: string | null
          nome_pre: string | null
          observacoes: string | null
          org_id: string | null
          pessoa_id: string | null
          profissao: string | null
          referencia_1_fone: string | null
          referencia_1_nome: string | null
          referencia_2_fone: string | null
          referencia_2_nome: string | null
          renda_mensal: number | null
          rg: string | null
          status: string | null
          telefone: string | null
          tem_fiador: boolean | null
          token: string
        }
        ComputedFields: never
        Insert: {
          cep?: string | null
          corretor_id?: string | null
          cpf?: string | null
          created_at?: string | null
          data_nascimento?: string | null
          email?: string | null
          email_pre?: string | null
          endereco_atual?: string | null
          enviado_em?: string | null
          estado_civil?: string | null
          id?: string
          imovel_id?: string | null
          negociacao_id?: string | null
          nome?: string | null
          nome_pre?: string | null
          observacoes?: string | null
          org_id?: string | null
          pessoa_id?: string | null
          profissao?: string | null
          referencia_1_fone?: string | null
          referencia_1_nome?: string | null
          referencia_2_fone?: string | null
          referencia_2_nome?: string | null
          renda_mensal?: number | null
          rg?: string | null
          status?: string | null
          telefone?: string | null
          tem_fiador?: boolean | null
          token?: string
        }
        Update: {
          cep?: string | null
          corretor_id?: string | null
          cpf?: string | null
          created_at?: string | null
          data_nascimento?: string | null
          email?: string | null
          email_pre?: string | null
          endereco_atual?: string | null
          enviado_em?: string | null
          estado_civil?: string | null
          id?: string
          imovel_id?: string | null
          negociacao_id?: string | null
          nome?: string | null
          nome_pre?: string | null
          observacoes?: string | null
          org_id?: string | null
          pessoa_id?: string | null
          profissao?: string | null
          referencia_1_fone?: string | null
          referencia_1_nome?: string | null
          referencia_2_fone?: string | null
          referencia_2_nome?: string | null
          renda_mensal?: number | null
          rg?: string | null
          status?: string | null
          telefone?: string | null
          tem_fiador?: boolean | null
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "fichas_cadastrais_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fichas_cadastrais_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fichas_cadastrais_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fichas_cadastrais_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fichas_cadastrais_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
        ]
      }
      follow_ups: {
        Row: {
          agendado_para: string
          cidade: string | null
          cliente_nome: string | null
          cliente_phone: string | null
          contador: number | null
          corretor_id: string
          created_at: string | null
          id: string
          org_id: string | null
          solicitacao_id: string | null
          status: string | null
          tipo_negocio: string | null
        }
        ComputedFields: never
        Insert: {
          agendado_para: string
          cidade?: string | null
          cliente_nome?: string | null
          cliente_phone?: string | null
          contador?: number | null
          corretor_id: string
          created_at?: string | null
          id?: string
          org_id?: string | null
          solicitacao_id?: string | null
          status?: string | null
          tipo_negocio?: string | null
        }
        Update: {
          agendado_para?: string
          cidade?: string | null
          cliente_nome?: string | null
          cliente_phone?: string | null
          contador?: number | null
          corretor_id?: string
          created_at?: string | null
          id?: string
          org_id?: string | null
          solicitacao_id?: string | null
          status?: string | null
          tipo_negocio?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "follow_ups_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "follow_ups_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      hub_canais: {
        Row: {
          ativo: boolean
          canal_key: string
          corretor_id: string
          id: string
          org_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          canal_key: string
          corretor_id: string
          id?: string
          org_id?: string | null
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          canal_key?: string
          corretor_id?: string
          id?: string
          org_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hub_canais_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hub_canais_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      identidades: {
        Row: {
          chave_hash: string
          created_at: string
          id: string
          tipo_chave: string
          versao_chave: number
        }
        ComputedFields: never
        Insert: {
          chave_hash: string
          created_at?: string
          id?: string
          tipo_chave: string
          versao_chave?: number
        }
        Update: {
          chave_hash?: string
          created_at?: string
          id?: string
          tipo_chave?: string
          versao_chave?: number
        }
        Relationships: []
      }
      imoveis: {
        Row: {
          aceita_animal: boolean | null
          aceita_negociacao: string | null
          area_total: number | null
          atribuido_em: string | null
          authorization_status: string | null
          autorizacao_enviada_em: string | null
          autorizacao_hash: string | null
          autorizacao_ip: string | null
          autorizacao_nome: string | null
          autorizacao_texto: string | null
          autorizacao_token: string | null
          autorizacao_user_agent: string | null
          autorizada_em: string | null
          bairro: string | null
          banheiros: number
          cartorio_registro: string | null
          cep: string | null
          cidade: string
          complemento: string | null
          contact_count: number | null
          corretor_id: string | null
          created_at: string | null
          descricao: string | null
          endereco: string | null
          estado: string | null
          exclusividade: string | null
          formas_pagamento: string[] | null
          gestor_recusados: string[]
          gestor_status: string | null
          gestor_token: string | null
          id: string
          image_urls: string[] | null
          lancamento: boolean | null
          latitude: number | null
          logradouro: string | null
          longitude: number | null
          match_count: number | null
          matching_ativo: boolean | null
          mobiliado: boolean
          neighborhood_id: string | null
          numero: string | null
          numero_complemento: string | null
          org_id: string | null
          percentual_comissao: string | null
          piscina: boolean
          prop_conjuge_cpf: string | null
          prop_conjuge_nome: string | null
          prop_conjuge_whatsapp: string | null
          prop_cpf_cnpj: string | null
          prop_email: string | null
          prop_estado_civil: string | null
          prop_matricula: string | null
          prop_nacionalidade: string | null
          prop_nome: string | null
          prop_profissao: string | null
          prop_rg: string | null
          prop_whatsapp: string | null
          proprietario_pessoa_id: string | null
          publico_no_site: boolean | null
          quartos: number
          source: string | null
          status: string | null
          tem_quintal: boolean | null
          tipo_imovel: string
          tipo_negocio: string
          titulo: string
          updated_at: string | null
          v0_id: string | null
          vagas: number | null
          validade_autorizacao: string | null
          valor: number
          valor_aluguel: number | null
          view_count: number | null
          whatsapp_optin: boolean
        }
        ComputedFields: never
        Insert: {
          aceita_animal?: boolean | null
          aceita_negociacao?: string | null
          area_total?: number | null
          atribuido_em?: string | null
          authorization_status?: string | null
          autorizacao_enviada_em?: string | null
          autorizacao_hash?: string | null
          autorizacao_ip?: string | null
          autorizacao_nome?: string | null
          autorizacao_texto?: string | null
          autorizacao_token?: string | null
          autorizacao_user_agent?: string | null
          autorizada_em?: string | null
          bairro?: string | null
          banheiros?: number
          cartorio_registro?: string | null
          cep?: string | null
          cidade: string
          complemento?: string | null
          contact_count?: number | null
          corretor_id?: string | null
          created_at?: string | null
          descricao?: string | null
          endereco?: string | null
          estado?: string | null
          exclusividade?: string | null
          formas_pagamento?: string[] | null
          gestor_recusados?: string[]
          gestor_status?: string | null
          gestor_token?: string | null
          id?: string
          image_urls?: string[] | null
          lancamento?: boolean | null
          latitude?: number | null
          logradouro?: string | null
          longitude?: number | null
          match_count?: number | null
          matching_ativo?: boolean | null
          mobiliado?: boolean
          neighborhood_id?: string | null
          numero?: string | null
          numero_complemento?: string | null
          org_id?: string | null
          percentual_comissao?: string | null
          piscina?: boolean
          prop_conjuge_cpf?: string | null
          prop_conjuge_nome?: string | null
          prop_conjuge_whatsapp?: string | null
          prop_cpf_cnpj?: string | null
          prop_email?: string | null
          prop_estado_civil?: string | null
          prop_matricula?: string | null
          prop_nacionalidade?: string | null
          prop_nome?: string | null
          prop_profissao?: string | null
          prop_rg?: string | null
          prop_whatsapp?: string | null
          proprietario_pessoa_id?: string | null
          publico_no_site?: boolean | null
          quartos?: number
          source?: string | null
          status?: string | null
          tem_quintal?: boolean | null
          tipo_imovel?: string
          tipo_negocio?: string
          titulo: string
          updated_at?: string | null
          v0_id?: string | null
          vagas?: number | null
          validade_autorizacao?: string | null
          valor: number
          valor_aluguel?: number | null
          view_count?: number | null
          whatsapp_optin?: boolean
        }
        Update: {
          aceita_animal?: boolean | null
          aceita_negociacao?: string | null
          area_total?: number | null
          atribuido_em?: string | null
          authorization_status?: string | null
          autorizacao_enviada_em?: string | null
          autorizacao_hash?: string | null
          autorizacao_ip?: string | null
          autorizacao_nome?: string | null
          autorizacao_texto?: string | null
          autorizacao_token?: string | null
          autorizacao_user_agent?: string | null
          autorizada_em?: string | null
          bairro?: string | null
          banheiros?: number
          cartorio_registro?: string | null
          cep?: string | null
          cidade?: string
          complemento?: string | null
          contact_count?: number | null
          corretor_id?: string | null
          created_at?: string | null
          descricao?: string | null
          endereco?: string | null
          estado?: string | null
          exclusividade?: string | null
          formas_pagamento?: string[] | null
          gestor_recusados?: string[]
          gestor_status?: string | null
          gestor_token?: string | null
          id?: string
          image_urls?: string[] | null
          lancamento?: boolean | null
          latitude?: number | null
          logradouro?: string | null
          longitude?: number | null
          match_count?: number | null
          matching_ativo?: boolean | null
          mobiliado?: boolean
          neighborhood_id?: string | null
          numero?: string | null
          numero_complemento?: string | null
          org_id?: string | null
          percentual_comissao?: string | null
          piscina?: boolean
          prop_conjuge_cpf?: string | null
          prop_conjuge_nome?: string | null
          prop_conjuge_whatsapp?: string | null
          prop_cpf_cnpj?: string | null
          prop_email?: string | null
          prop_estado_civil?: string | null
          prop_matricula?: string | null
          prop_nacionalidade?: string | null
          prop_nome?: string | null
          prop_profissao?: string | null
          prop_rg?: string | null
          prop_whatsapp?: string | null
          proprietario_pessoa_id?: string | null
          publico_no_site?: boolean | null
          quartos?: number
          source?: string | null
          status?: string | null
          tem_quintal?: boolean | null
          tipo_imovel?: string
          tipo_negocio?: string
          titulo?: string
          updated_at?: string | null
          v0_id?: string | null
          vagas?: number | null
          validade_autorizacao?: string | null
          valor?: number
          valor_aluguel?: number | null
          view_count?: number | null
          whatsapp_optin?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "imoveis_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "imoveis_neighborhood_id_fkey"
            columns: ["neighborhood_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "imoveis_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "imoveis_proprietario_pessoa_id_fkey"
            columns: ["proprietario_pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
        ]
      }
      indices_economicos: {
        Row: {
          competencia: string
          created_at: string
          fonte: string
          id: string
          indice: string
          percentual: number
        }
        ComputedFields: never
        Insert: {
          competencia: string
          created_at?: string
          fonte?: string
          id?: string
          indice: string
          percentual: number
        }
        Update: {
          competencia?: string
          created_at?: string
          fonte?: string
          id?: string
          indice?: string
          percentual?: number
        }
        Relationships: []
      }
      interacoes: {
        Row: {
          canal: string | null
          corretor_id: string | null
          created_at: string
          created_by: string | null
          detalhe: string | null
          id: string
          imovel_id: string | null
          metadata: NonNullable<Json>
          negociacao_id: string | null
          ocorreu_em: string
          org_id: string | null
          parceria_id: string | null
          pessoa_id: string | null
          resultado: string | null
          solicitacao_id: string | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          corretor_id?: string | null
          created_at?: string
          created_by?: string | null
          detalhe?: string | null
          id?: string
          imovel_id?: string | null
          metadata?: NonNullable<Json>
          negociacao_id?: string | null
          ocorreu_em?: string
          org_id?: string | null
          parceria_id?: string | null
          pessoa_id?: string | null
          resultado?: string | null
          solicitacao_id?: string | null
          tipo: string
        }
        Update: {
          canal?: string | null
          corretor_id?: string | null
          created_at?: string
          created_by?: string | null
          detalhe?: string | null
          id?: string
          imovel_id?: string | null
          metadata?: NonNullable<Json>
          negociacao_id?: string | null
          ocorreu_em?: string
          org_id?: string | null
          parceria_id?: string | null
          pessoa_id?: string | null
          resultado?: string | null
          solicitacao_id?: string | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "interacoes_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacoes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacoes_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacoes_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacoes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacoes_parceria_id_fkey"
            columns: ["parceria_id"]
            isOneToOne: false
            referencedRelation: "parcerias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacoes_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "interacoes_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      lancamentos: {
        Row: {
          categoria: string
          comissao_id: string | null
          competencia: string | null
          conta_id: string | null
          contrato_id: string | null
          corretor_id: string
          created_at: string
          criado_por: string | null
          data: string
          descricao: string
          estornado_em: string | null
          estorno_de: string | null
          grupo_id: string | null
          id: string
          imovel_id: string | null
          negociacao_id: string | null
          org_id: string | null
          origem_id: string | null
          origem_papel: string | null
          origem_tabela: string | null
          parcela_id: string | null
          pessoa_id: string | null
          realizado_em: string | null
          repasse_id: string | null
          status: string
          tipo: string
          updated_at: string
          valor: number
          vencimento: string | null
        }
        ComputedFields: never
        Insert: {
          categoria: string
          comissao_id?: string | null
          competencia?: string | null
          conta_id?: string | null
          contrato_id?: string | null
          corretor_id: string
          created_at?: string
          criado_por?: string | null
          data: string
          descricao: string
          estornado_em?: string | null
          estorno_de?: string | null
          grupo_id?: string | null
          id?: string
          imovel_id?: string | null
          negociacao_id?: string | null
          org_id?: string | null
          origem_id?: string | null
          origem_papel?: string | null
          origem_tabela?: string | null
          parcela_id?: string | null
          pessoa_id?: string | null
          realizado_em?: string | null
          repasse_id?: string | null
          status?: string
          tipo: string
          updated_at?: string
          valor: number
          vencimento?: string | null
        }
        Update: {
          categoria?: string
          comissao_id?: string | null
          competencia?: string | null
          conta_id?: string | null
          contrato_id?: string | null
          corretor_id?: string
          created_at?: string
          criado_por?: string | null
          data?: string
          descricao?: string
          estornado_em?: string | null
          estorno_de?: string | null
          grupo_id?: string | null
          id?: string
          imovel_id?: string | null
          negociacao_id?: string | null
          org_id?: string | null
          origem_id?: string | null
          origem_papel?: string | null
          origem_tabela?: string | null
          parcela_id?: string | null
          pessoa_id?: string | null
          realizado_em?: string | null
          repasse_id?: string | null
          status?: string
          tipo?: string
          updated_at?: string
          valor?: number
          vencimento?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lancamentos_comissao_id_fkey"
            columns: ["comissao_id"]
            isOneToOne: false
            referencedRelation: "comissoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_conta_id_fkey"
            columns: ["conta_id"]
            isOneToOne: false
            referencedRelation: "contas_financeiras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_criado_por_fkey"
            columns: ["criado_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_estorno_de_fkey"
            columns: ["estorno_de"]
            isOneToOne: false
            referencedRelation: "lancamentos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "contrato_parcelas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lancamentos_repasse_id_fkey"
            columns: ["repasse_id"]
            isOneToOne: false
            referencedRelation: "repasses"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          aceite_imovel_em: string | null
          aceite_solicitacao_em: string | null
          comissao_split: string | null
          created_at: string | null
          id: string
          imovel_id: string | null
          is_partnership: boolean
          kanban_stage: string
          obs_parceria: string | null
          org_imovel_id: string | null
          org_solicitacao_id: string | null
          partnership_status: string
          prazo_parceria_dias: number | null
          property_corretor_id: string | null
          request_corretor_id: string | null
          responsavel_atend: string | null
          score: number
          score_detalhado: Json | null
          solicitacao_id: string | null
          status: string | null
          termos_historico: NonNullable<Json>
          termos_por: string | null
          termos_rodada: number
          tipo: string | null
          updated_at: string | null
          v0_agency_match_id: string | null
          lead_bloqueado_plano: boolean | null
          tentativas_esgotadas_plano: boolean | null
        }
        ComputedFields: "lead_bloqueado_plano" | "tentativas_esgotadas_plano"
        Insert: {
          aceite_imovel_em?: string | null
          aceite_solicitacao_em?: string | null
          comissao_split?: string | null
          created_at?: string | null
          id?: string
          imovel_id?: string | null
          is_partnership?: boolean
          kanban_stage?: string
          obs_parceria?: string | null
          org_imovel_id?: string | null
          org_solicitacao_id?: string | null
          partnership_status?: string
          prazo_parceria_dias?: number | null
          property_corretor_id?: string | null
          request_corretor_id?: string | null
          responsavel_atend?: string | null
          score?: number
          score_detalhado?: Json | null
          solicitacao_id?: string | null
          status?: string | null
          termos_historico?: NonNullable<Json>
          termos_por?: string | null
          termos_rodada?: number
          tipo?: string | null
          updated_at?: string | null
          v0_agency_match_id?: string | null
        }
        Update: {
          aceite_imovel_em?: string | null
          aceite_solicitacao_em?: string | null
          comissao_split?: string | null
          created_at?: string | null
          id?: string
          imovel_id?: string | null
          is_partnership?: boolean
          kanban_stage?: string
          obs_parceria?: string | null
          org_imovel_id?: string | null
          org_solicitacao_id?: string | null
          partnership_status?: string
          prazo_parceria_dias?: number | null
          property_corretor_id?: string | null
          request_corretor_id?: string | null
          responsavel_atend?: string | null
          score?: number
          score_detalhado?: Json | null
          solicitacao_id?: string | null
          status?: string | null
          termos_historico?: NonNullable<Json>
          termos_por?: string | null
          termos_rodada?: number
          tipo?: string | null
          updated_at?: string | null
          v0_agency_match_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_org_imovel_id_fkey"
            columns: ["org_imovel_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_org_solicitacao_id_fkey"
            columns: ["org_solicitacao_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_property_corretor_id_fkey"
            columns: ["property_corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_request_corretor_id_fkey"
            columns: ["request_corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_termos_por_fkey"
            columns: ["termos_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
        ]
      }
      membros: {
        Row: {
          created_at: string
          id: string
          org_id: string
          papel: string
          status: string
          unidade_id: string | null
          usuario_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          org_id: string
          papel: string
          status?: string
          unidade_id?: string | null
          usuario_id: string
        }
        Update: {
          created_at?: string
          id?: string
          org_id?: string
          papel?: string
          status?: string
          unidade_id?: string | null
          usuario_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membros_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membros_usuario_id_fkey"
            columns: ["usuario_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
        ]
      }
      mensagens: {
        Row: {
          arquivo_url: string | null
          conteudo: string
          corretor_id: string | null
          created_at: string | null
          fixada: boolean | null
          id: string
          lida: boolean | null
          lida_em: string | null
          negociacao_id: string | null
          parceria_id: string | null
          remetente_id: string | null
          tipo: string | null
          v0_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          arquivo_url?: string | null
          conteudo: string
          corretor_id?: string | null
          created_at?: string | null
          fixada?: boolean | null
          id?: string
          lida?: boolean | null
          lida_em?: string | null
          negociacao_id?: string | null
          parceria_id?: string | null
          remetente_id?: string | null
          tipo?: string | null
          v0_message_id?: string | null
        }
        Update: {
          arquivo_url?: string | null
          conteudo?: string
          corretor_id?: string | null
          created_at?: string | null
          fixada?: boolean | null
          id?: string
          lida?: boolean | null
          lida_em?: string | null
          negociacao_id?: string | null
          parceria_id?: string | null
          remetente_id?: string | null
          tipo?: string | null
          v0_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mensagens_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_parceria_id_fkey"
            columns: ["parceria_id"]
            isOneToOne: false
            referencedRelation: "parcerias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mensagens_remetente_id_fkey"
            columns: ["remetente_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
        ]
      }
      negociacao_historico: {
        Row: {
          coluna_anterior: string | null
          coluna_nova: string
          created_at: string | null
          id: string
          movido_por: string | null
          negociacao_id: string | null
          notas: string | null
        }
        ComputedFields: never
        Insert: {
          coluna_anterior?: string | null
          coluna_nova: string
          created_at?: string | null
          id?: string
          movido_por?: string | null
          negociacao_id?: string | null
          notas?: string | null
        }
        Update: {
          coluna_anterior?: string | null
          coluna_nova?: string
          created_at?: string | null
          id?: string
          movido_por?: string | null
          negociacao_id?: string | null
          notas?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "negociacao_historico_movido_por_fkey"
            columns: ["movido_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negociacao_historico_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      negociacoes: {
        Row: {
          checklist: Json | null
          coluna: string
          corretor_id: string | null
          created_at: string | null
          detalhe: string | null
          id: string
          notas: string | null
          org_id: string | null
          parceria_id: string | null
          titulo: string | null
          updated_at: string | null
          v0_deal_pipeline_id: string | null
        }
        ComputedFields: never
        Insert: {
          checklist?: Json | null
          coluna?: string
          corretor_id?: string | null
          created_at?: string | null
          detalhe?: string | null
          id?: string
          notas?: string | null
          org_id?: string | null
          parceria_id?: string | null
          titulo?: string | null
          updated_at?: string | null
          v0_deal_pipeline_id?: string | null
        }
        Update: {
          checklist?: Json | null
          coluna?: string
          corretor_id?: string | null
          created_at?: string | null
          detalhe?: string | null
          id?: string
          notas?: string | null
          org_id?: string | null
          parceria_id?: string | null
          titulo?: string | null
          updated_at?: string | null
          v0_deal_pipeline_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "negociacoes_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negociacoes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "negociacoes_parceria_id_fkey"
            columns: ["parceria_id"]
            isOneToOne: false
            referencedRelation: "parcerias"
            referencedColumns: ["id"]
          },
        ]
      }
      neighborhoods: {
        Row: {
          active: boolean | null
          city_id: string | null
          created_at: string | null
          created_by: string | null
          id: string
          name: string
          slug: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean | null
          city_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          name: string
          slug?: string | null
          updated_at?: string | null
        }
        Update: {
          active?: boolean | null
          city_id?: string | null
          created_at?: string | null
          created_by?: string | null
          id?: string
          name?: string
          slug?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "neighborhoods_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      notificacoes: {
        Row: {
          corretor_id: string | null
          created_at: string | null
          enviada_em: string | null
          enviada_whatsapp: boolean | null
          evento_id: string | null
          id: string
          imovel_id: string | null
          lida: boolean | null
          mensagem: string
          metadata: Json | null
          org_id: string | null
          rota: string | null
          solicitacao_id: string | null
          template_type: string | null
          tipo: string
          titulo: string
          v0_notification_id: string | null
        }
        ComputedFields: never
        Insert: {
          corretor_id?: string | null
          created_at?: string | null
          enviada_em?: string | null
          enviada_whatsapp?: boolean | null
          evento_id?: string | null
          id?: string
          imovel_id?: string | null
          lida?: boolean | null
          mensagem: string
          metadata?: Json | null
          org_id?: string | null
          rota?: string | null
          solicitacao_id?: string | null
          template_type?: string | null
          tipo: string
          titulo: string
          v0_notification_id?: string | null
        }
        Update: {
          corretor_id?: string | null
          created_at?: string | null
          enviada_em?: string | null
          enviada_whatsapp?: boolean | null
          evento_id?: string | null
          id?: string
          imovel_id?: string | null
          lida?: boolean | null
          mensagem?: string
          metadata?: Json | null
          org_id?: string | null
          rota?: string | null
          solicitacao_id?: string | null
          template_type?: string | null
          tipo?: string
          titulo?: string
          v0_notification_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notificacoes_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_evento_id_fkey"
            columns: ["evento_id"]
            isOneToOne: false
            referencedRelation: "eventos_outbox"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notificacoes_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      organizacoes: {
        Row: {
          created_at: string
          criada_por: string | null
          documento: string | null
          id: string
          nome: string
          slug: string | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          criada_por?: string | null
          documento?: string | null
          id?: string
          nome: string
          slug?: string | null
          tipo?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          criada_por?: string | null
          documento?: string | null
          id?: string
          nome?: string
          slug?: string | null
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "organizacoes_criada_por_fkey"
            columns: ["criada_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
        ]
      }
      pagamentos: {
        Row: {
          comprovante_url: string | null
          corretor_id: string
          created_at: string
          data_pagamento: string | null
          data_vencimento: string
          forma_pagamento: string | null
          id: string
          mes_referencia: string
          observacao: string | null
          org_id: string | null
          plano: string
          registrado_por: string | null
          status: string
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          comprovante_url?: string | null
          corretor_id: string
          created_at?: string
          data_pagamento?: string | null
          data_vencimento: string
          forma_pagamento?: string | null
          id?: string
          mes_referencia: string
          observacao?: string | null
          org_id?: string | null
          plano: string
          registrado_por?: string | null
          status?: string
          updated_at?: string
          valor?: number
        }
        Update: {
          comprovante_url?: string | null
          corretor_id?: string
          created_at?: string
          data_pagamento?: string | null
          data_vencimento?: string
          forma_pagamento?: string | null
          id?: string
          mes_referencia?: string
          observacao?: string | null
          org_id?: string | null
          plano?: string
          registrado_por?: string | null
          status?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "pagamentos_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pagamentos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      parcela_itens: {
        Row: {
          created_at: string
          descricao: string
          id: string
          parcela_id: string
          tipo: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao: string
          id?: string
          parcela_id: string
          tipo?: string
          valor: number
        }
        Update: {
          created_at?: string
          descricao?: string
          id?: string
          parcela_id?: string
          tipo?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "parcela_itens_parcela_id_fkey"
            columns: ["parcela_id"]
            isOneToOne: false
            referencedRelation: "contrato_parcelas"
            referencedColumns: ["id"]
          },
        ]
      }
      parcerias: {
        Row: {
          comissao_split: string | null
          corretor_id: string | null
          corretor_proponente_id: string | null
          corretor_receptor_id: string | null
          created_at: string | null
          dados_liberados: boolean | null
          encerrado_em: string | null
          expires_at: string | null
          id: string
          is_partnership: boolean | null
          match_id: string | null
          motivo_encerramento: string | null
          observacoes: string | null
          org_proponente_id: string | null
          org_receptor_id: string | null
          prazo_dias: number | null
          proponente_assinou_em: string | null
          receptor_assinou_em: string | null
          rejected_by: string | null
          rejection_reason: string | null
          responsavel_atendimento: string | null
          rodada: number
          status: string | null
          term_generated_at: string | null
          term_hash: string | null
          termo_texto: string | null
          termos_historico: NonNullable<Json>
          updated_at: string | null
          v0_partnership_match_id: string | null
        }
        ComputedFields: never
        Insert: {
          comissao_split?: string | null
          corretor_id?: string | null
          corretor_proponente_id?: string | null
          corretor_receptor_id?: string | null
          created_at?: string | null
          dados_liberados?: boolean | null
          encerrado_em?: string | null
          expires_at?: string | null
          id?: string
          is_partnership?: boolean | null
          match_id?: string | null
          motivo_encerramento?: string | null
          observacoes?: string | null
          org_proponente_id?: string | null
          org_receptor_id?: string | null
          prazo_dias?: number | null
          proponente_assinou_em?: string | null
          receptor_assinou_em?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          responsavel_atendimento?: string | null
          rodada?: number
          status?: string | null
          term_generated_at?: string | null
          term_hash?: string | null
          termo_texto?: string | null
          termos_historico?: NonNullable<Json>
          updated_at?: string | null
          v0_partnership_match_id?: string | null
        }
        Update: {
          comissao_split?: string | null
          corretor_id?: string | null
          corretor_proponente_id?: string | null
          corretor_receptor_id?: string | null
          created_at?: string | null
          dados_liberados?: boolean | null
          encerrado_em?: string | null
          expires_at?: string | null
          id?: string
          is_partnership?: boolean | null
          match_id?: string | null
          motivo_encerramento?: string | null
          observacoes?: string | null
          org_proponente_id?: string | null
          org_receptor_id?: string | null
          prazo_dias?: number | null
          proponente_assinou_em?: string | null
          receptor_assinou_em?: string | null
          rejected_by?: string | null
          rejection_reason?: string | null
          responsavel_atendimento?: string | null
          rodada?: number
          status?: string | null
          term_generated_at?: string | null
          term_hash?: string | null
          termo_texto?: string | null
          termos_historico?: NonNullable<Json>
          updated_at?: string | null
          v0_partnership_match_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "parcerias_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcerias_corretor_proponente_id_fkey"
            columns: ["corretor_proponente_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcerias_corretor_receptor_id_fkey"
            columns: ["corretor_receptor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcerias_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcerias_org_proponente_id_fkey"
            columns: ["org_proponente_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "parcerias_org_receptor_id_fkey"
            columns: ["org_receptor_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      pessoas: {
        Row: {
          consentimento_whatsapp: boolean
          created_at: string
          documento: string | null
          documento_norm: string | null
          email: string | null
          id: string
          legado: Json | null
          nome: string
          nome_norm: string | null
          observacoes: string | null
          org_id: string
          origem: string
          responsavel_id: string | null
          telefone: string | null
          telefone_norm: string | null
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          consentimento_whatsapp?: boolean
          created_at?: string
          documento?: string | null
          documento_norm?: never
          email?: string | null
          id?: string
          legado?: Json | null
          nome: string
          nome_norm?: never
          observacoes?: string | null
          org_id: string
          origem?: string
          responsavel_id?: string | null
          telefone?: string | null
          telefone_norm?: never
          tipo?: string
          updated_at?: string
        }
        Update: {
          consentimento_whatsapp?: boolean
          created_at?: string
          documento?: string | null
          documento_norm?: never
          email?: string | null
          id?: string
          legado?: Json | null
          nome?: string
          nome_norm?: never
          observacoes?: string | null
          org_id?: string
          origem?: string
          responsavel_id?: string | null
          telefone?: string | null
          telefone_norm?: never
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pessoas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pessoas_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
        ]
      }
      pessoas_identidades: {
        Row: {
          created_at: string
          identidade_id: string
          pessoa_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          identidade_id: string
          pessoa_id: string
        }
        Update: {
          created_at?: string
          identidade_id?: string
          pessoa_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "pessoas_identidades_identidade_id_fkey"
            columns: ["identidade_id"]
            isOneToOne: false
            referencedRelation: "identidades"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pessoas_identidades_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
        ]
      }
      pessoas_revisao: {
        Row: {
          candidatos: NonNullable<Json>
          created_at: string
          dados_novos: Json | null
          id: string
          motivo: string
          org_id: string
          pessoa_id: string | null
          registro: Json | null
          resolvido_em: string | null
          resolvido_por: string | null
          responsavel_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          candidatos?: NonNullable<Json>
          created_at?: string
          dados_novos?: Json | null
          id?: string
          motivo: string
          org_id: string
          pessoa_id?: string | null
          registro?: Json | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          responsavel_id?: string | null
          status?: string
        }
        Update: {
          candidatos?: NonNullable<Json>
          created_at?: string
          dados_novos?: Json | null
          id?: string
          motivo?: string
          org_id?: string
          pessoa_id?: string | null
          registro?: Json | null
          resolvido_em?: string | null
          resolvido_por?: string | null
          responsavel_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pessoas_revisao_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pessoas_revisao_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pessoas_revisao_resolvido_por_fkey"
            columns: ["resolvido_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pessoas_revisao_responsavel_id_fkey"
            columns: ["responsavel_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
        ]
      }
      planos: {
        Row: {
          ativo: boolean
          cor: string
          created_at: string
          id: string
          limite_imoveis: number
          limite_leads_por_imovel: number
          limite_parcerias_por_lead: number
          limite_solicitacoes: number
          nome: string
          ordem: number
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          cor?: string
          created_at?: string
          id: string
          limite_imoveis?: number
          limite_leads_por_imovel?: number
          limite_parcerias_por_lead?: number
          limite_solicitacoes?: number
          nome: string
          ordem?: number
          updated_at?: string
          valor?: number
        }
        Update: {
          ativo?: boolean
          cor?: string
          created_at?: string
          id?: string
          limite_imoveis?: number
          limite_leads_por_imovel?: number
          limite_parcerias_por_lead?: number
          limite_solicitacoes?: number
          nome?: string
          ordem?: number
          updated_at?: string
          valor?: number
        }
        Relationships: []
      }
      propostas: {
        Row: {
          autor: string
          condicoes: string | null
          corretor_id: string | null
          created_at: string
          created_by: string | null
          forma_pagamento: string | null
          id: string
          imovel_id: string
          motivo_resposta: string | null
          negociacao_id: string | null
          org_id: string | null
          parceria_id: string | null
          pessoa_id: string | null
          proposta_anterior_id: string | null
          respondida_em: string | null
          solicitacao_id: string | null
          status: string
          updated_at: string
          validade: string | null
          valor: number
        }
        ComputedFields: never
        Insert: {
          autor?: string
          condicoes?: string | null
          corretor_id?: string | null
          created_at?: string
          created_by?: string | null
          forma_pagamento?: string | null
          id?: string
          imovel_id: string
          motivo_resposta?: string | null
          negociacao_id?: string | null
          org_id?: string | null
          parceria_id?: string | null
          pessoa_id?: string | null
          proposta_anterior_id?: string | null
          respondida_em?: string | null
          solicitacao_id?: string | null
          status?: string
          updated_at?: string
          validade?: string | null
          valor: number
        }
        Update: {
          autor?: string
          condicoes?: string | null
          corretor_id?: string | null
          created_at?: string
          created_by?: string | null
          forma_pagamento?: string | null
          id?: string
          imovel_id?: string
          motivo_resposta?: string | null
          negociacao_id?: string | null
          org_id?: string | null
          parceria_id?: string | null
          pessoa_id?: string | null
          proposta_anterior_id?: string | null
          respondida_em?: string | null
          solicitacao_id?: string | null
          status?: string
          updated_at?: string
          validade?: string | null
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "propostas_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_parceria_id_fkey"
            columns: ["parceria_id"]
            isOneToOne: false
            referencedRelation: "parcerias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_proposta_anterior_id_fkey"
            columns: ["proposta_anterior_id"]
            isOneToOne: false
            referencedRelation: "propostas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "propostas_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      regras_comissao: {
        Row: {
          atualizado_por: string | null
          modelo: string
          org_id: string
          pct_captador: number
          pct_imobiliaria: number
          pct_vendedor: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          atualizado_por?: string | null
          modelo: string
          org_id: string
          pct_captador: number
          pct_imobiliaria: number
          pct_vendedor: number
          updated_at?: string
        }
        Update: {
          atualizado_por?: string | null
          modelo?: string
          org_id?: string
          pct_captador?: number
          pct_imobiliaria?: number
          pct_vendedor?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "regras_comissao_atualizado_por_fkey"
            columns: ["atualizado_por"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "regras_comissao_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      repasses: {
        Row: {
          agencia: string | null
          banco: string | null
          competencia: string
          conta: string | null
          contrato_id: string
          corretor_id: string
          created_at: string
          data_repasse: string | null
          despesas_proprietario: number
          id: string
          observacao: string | null
          org_id: string | null
          pix_chave: string | null
          status: string
          taxa_administracao: number
          updated_at: string
          valor_aluguel: number
          valor_liquido: number | null
        }
        ComputedFields: never
        Insert: {
          agencia?: string | null
          banco?: string | null
          competencia: string
          conta?: string | null
          contrato_id: string
          corretor_id: string
          created_at?: string
          data_repasse?: string | null
          despesas_proprietario?: number
          id?: string
          observacao?: string | null
          org_id?: string | null
          pix_chave?: string | null
          status?: string
          taxa_administracao?: number
          updated_at?: string
          valor_aluguel: number
          valor_liquido?: never
        }
        Update: {
          agencia?: string | null
          banco?: string | null
          competencia?: string
          conta?: string | null
          contrato_id?: string
          corretor_id?: string
          created_at?: string
          data_repasse?: string | null
          despesas_proprietario?: number
          id?: string
          observacao?: string | null
          org_id?: string | null
          pix_chave?: string | null
          status?: string
          taxa_administracao?: number
          updated_at?: string
          valor_aluguel?: number
          valor_liquido?: never
        }
        Relationships: [
          {
            foreignKeyName: "repasses_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repasses_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "repasses_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacao_eventos: {
        Row: {
          canal: string | null
          corretor_id: string | null
          created_at: string
          detalhe: string | null
          id: string
          imovel_id: string | null
          metadata: NonNullable<Json>
          solicitacao_id: string
          sucesso: boolean | null
          tipo: string
        }
        ComputedFields: never
        Insert: {
          canal?: string | null
          corretor_id?: string | null
          created_at?: string
          detalhe?: string | null
          id?: string
          imovel_id?: string | null
          metadata?: NonNullable<Json>
          solicitacao_id: string
          sucesso?: boolean | null
          tipo: string
        }
        Update: {
          canal?: string | null
          corretor_id?: string | null
          created_at?: string
          detalhe?: string | null
          id?: string
          imovel_id?: string | null
          metadata?: NonNullable<Json>
          solicitacao_id?: string
          sucesso?: boolean | null
          tipo?: string
        }
        Relationships: [
          {
            foreignKeyName: "solicitacao_eventos_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      solicitacoes: {
        Row: {
          atribuido_em: string | null
          bairro_desejado: string | null
          bairros_desejados: string[] | null
          banheiros: number | null
          cidade: string
          cliente_email: string | null
          cliente_nome: string
          cliente_phone: string
          corretor_id: string | null
          created_at: string | null
          id: string
          kanban_coluna: string
          motivo_perda: string | null
          motivo_perda_detalhe: string | null
          neighborhood_id: string | null
          observacoes: string | null
          org_id: string | null
          perdida_em: string | null
          pessoa_id: string | null
          prazo_fechar: string | null
          qtd_imoveis_enviados: number
          quartos: number | null
          quer_mobiliado: boolean
          quer_piscina: boolean
          quer_quintal: boolean
          reativada_em: string | null
          source: string | null
          status: string | null
          tem_animal: boolean | null
          tipo_imovel: string
          tipo_negocio: string
          ultima_interacao_em: string | null
          ultimo_contato_em: string | null
          ultimo_followup_em: string | null
          ultimo_followup_status: string | null
          updated_at: string | null
          v0_id: string | null
          vagas: number | null
          valor_max: number | null
          valor_min: number | null
          whatsapp_optin: boolean
        }
        ComputedFields: never
        Insert: {
          atribuido_em?: string | null
          bairro_desejado?: string | null
          bairros_desejados?: string[] | null
          banheiros?: number | null
          cidade: string
          cliente_email?: string | null
          cliente_nome: string
          cliente_phone: string
          corretor_id?: string | null
          created_at?: string | null
          id?: string
          kanban_coluna?: string
          motivo_perda?: string | null
          motivo_perda_detalhe?: string | null
          neighborhood_id?: string | null
          observacoes?: string | null
          org_id?: string | null
          perdida_em?: string | null
          pessoa_id?: string | null
          prazo_fechar?: string | null
          qtd_imoveis_enviados?: number
          quartos?: number | null
          quer_mobiliado?: boolean
          quer_piscina?: boolean
          quer_quintal?: boolean
          reativada_em?: string | null
          source?: string | null
          status?: string | null
          tem_animal?: boolean | null
          tipo_imovel?: string
          tipo_negocio?: string
          ultima_interacao_em?: string | null
          ultimo_contato_em?: string | null
          ultimo_followup_em?: string | null
          ultimo_followup_status?: string | null
          updated_at?: string | null
          v0_id?: string | null
          vagas?: number | null
          valor_max?: number | null
          valor_min?: number | null
          whatsapp_optin?: boolean
        }
        Update: {
          atribuido_em?: string | null
          bairro_desejado?: string | null
          bairros_desejados?: string[] | null
          banheiros?: number | null
          cidade?: string
          cliente_email?: string | null
          cliente_nome?: string
          cliente_phone?: string
          corretor_id?: string | null
          created_at?: string | null
          id?: string
          kanban_coluna?: string
          motivo_perda?: string | null
          motivo_perda_detalhe?: string | null
          neighborhood_id?: string | null
          observacoes?: string | null
          org_id?: string | null
          perdida_em?: string | null
          pessoa_id?: string | null
          prazo_fechar?: string | null
          qtd_imoveis_enviados?: number
          quartos?: number | null
          quer_mobiliado?: boolean
          quer_piscina?: boolean
          quer_quintal?: boolean
          reativada_em?: string | null
          source?: string | null
          status?: string | null
          tem_animal?: boolean | null
          tipo_imovel?: string
          tipo_negocio?: string
          ultima_interacao_em?: string | null
          ultimo_contato_em?: string | null
          ultimo_followup_em?: string | null
          ultimo_followup_status?: string | null
          updated_at?: string | null
          v0_id?: string | null
          vagas?: number | null
          valor_max?: number | null
          valor_min?: number | null
          whatsapp_optin?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "solicitacoes_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_neighborhood_id_fkey"
            columns: ["neighborhood_id"]
            isOneToOne: false
            referencedRelation: "neighborhoods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "solicitacoes_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
        ]
      }
      terms_acceptance: {
        Row: {
          accepted_at: string | null
          created_at: string | null
          email: string | null
          id: string
          ip_address: string | null
          terms_type: string
          terms_version: string
          user_agent: string | null
          user_name: string | null
          user_phone: string
          user_type: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          ip_address?: string | null
          terms_type: string
          terms_version: string
          user_agent?: string | null
          user_name?: string | null
          user_phone: string
          user_type: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string | null
          email?: string | null
          id?: string
          ip_address?: string | null
          terms_type?: string
          terms_version?: string
          user_agent?: string | null
          user_name?: string | null
          user_phone?: string
          user_type?: string
        }
        Relationships: []
      }
      user_reputation: {
        Row: {
          average_rating: number | null
          badge: string | null
          blocked_by_count: number | null
          communication_avg: number | null
          created_at: string | null
          has_trusted_badge: boolean | null
          honesty_avg: number | null
          id: string
          punctuality_avg: number | null
          quality_property_avg: number | null
          seriousness_avg: number | null
          total_reviews: number | null
          updated_at: string | null
          user_phone: string
          user_type: string
        }
        ComputedFields: never
        Insert: {
          average_rating?: number | null
          badge?: string | null
          blocked_by_count?: number | null
          communication_avg?: number | null
          created_at?: string | null
          has_trusted_badge?: boolean | null
          honesty_avg?: number | null
          id?: string
          punctuality_avg?: number | null
          quality_property_avg?: number | null
          seriousness_avg?: number | null
          total_reviews?: number | null
          updated_at?: string | null
          user_phone: string
          user_type: string
        }
        Update: {
          average_rating?: number | null
          badge?: string | null
          blocked_by_count?: number | null
          communication_avg?: number | null
          created_at?: string | null
          has_trusted_badge?: boolean | null
          honesty_avg?: number | null
          id?: string
          punctuality_avg?: number | null
          quality_property_avg?: number | null
          seriousness_avg?: number | null
          total_reviews?: number | null
          updated_at?: string | null
          user_phone?: string
          user_type?: string
        }
        Relationships: []
      }
      venda_planos: {
        Row: {
          contrato_id: string
          corretor_id: string
          created_at: string
          data_primeira_parcela: string
          dia_vencimento: number | null
          id: string
          indice_correcao: string | null
          num_parcelas: number
          observacoes: string | null
          org_id: string | null
          sistema: string
          taxa_juros_mensal: number
          updated_at: string
          valor_entrada: number
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          contrato_id: string
          corretor_id: string
          created_at?: string
          data_primeira_parcela: string
          dia_vencimento?: number | null
          id?: string
          indice_correcao?: string | null
          num_parcelas: number
          observacoes?: string | null
          org_id?: string | null
          sistema?: string
          taxa_juros_mensal?: number
          updated_at?: string
          valor_entrada?: number
          valor_total: number
        }
        Update: {
          contrato_id?: string
          corretor_id?: string
          created_at?: string
          data_primeira_parcela?: string
          dia_vencimento?: number | null
          id?: string
          indice_correcao?: string | null
          num_parcelas?: number
          observacoes?: string | null
          org_id?: string | null
          sistema?: string
          taxa_juros_mensal?: number
          updated_at?: string
          valor_entrada?: number
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "venda_planos_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: true
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venda_planos_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "venda_planos_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      visitas: {
        Row: {
          agendada_para: string
          concluida_em: string | null
          corretor_id: string | null
          created_at: string
          created_by: string | null
          duracao_min: number
          feedback_cliente: string | null
          id: string
          imovel_id: string
          interesse: number | null
          local_encontro: string | null
          motivo_cancelamento: string | null
          negociacao_id: string | null
          observacoes: string | null
          org_id: string | null
          parceria_id: string | null
          pessoa_id: string | null
          solicitacao_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          agendada_para: string
          concluida_em?: string | null
          corretor_id?: string | null
          created_at?: string
          created_by?: string | null
          duracao_min?: number
          feedback_cliente?: string | null
          id?: string
          imovel_id: string
          interesse?: number | null
          local_encontro?: string | null
          motivo_cancelamento?: string | null
          negociacao_id?: string | null
          observacoes?: string | null
          org_id?: string | null
          parceria_id?: string | null
          pessoa_id?: string | null
          solicitacao_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          agendada_para?: string
          concluida_em?: string | null
          corretor_id?: string | null
          created_at?: string
          created_by?: string | null
          duracao_min?: number
          feedback_cliente?: string | null
          id?: string
          imovel_id?: string
          interesse?: number | null
          local_encontro?: string | null
          motivo_cancelamento?: string | null
          negociacao_id?: string | null
          observacoes?: string | null
          org_id?: string | null
          parceria_id?: string | null
          pessoa_id?: string | null
          solicitacao_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "visitas_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitas_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitas_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitas_negociacao_id_fkey"
            columns: ["negociacao_id"]
            isOneToOne: false
            referencedRelation: "negociacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitas_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitas_parceria_id_fkey"
            columns: ["parceria_id"]
            isOneToOne: false
            referencedRelation: "parcerias"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitas_pessoa_id_fkey"
            columns: ["pessoa_id"]
            isOneToOne: false
            referencedRelation: "pessoas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "visitas_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      vistoria_itens: {
        Row: {
          ambiente: string
          created_at: string
          estado: string
          foto_urls: string[] | null
          id: string
          item: string
          observacao: string | null
          updated_at: string
          vistoria_id: string
        }
        ComputedFields: never
        Insert: {
          ambiente: string
          created_at?: string
          estado?: string
          foto_urls?: string[] | null
          id?: string
          item: string
          observacao?: string | null
          updated_at?: string
          vistoria_id: string
        }
        Update: {
          ambiente?: string
          created_at?: string
          estado?: string
          foto_urls?: string[] | null
          id?: string
          item?: string
          observacao?: string | null
          updated_at?: string
          vistoria_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vistoria_itens_vistoria_id_fkey"
            columns: ["vistoria_id"]
            isOneToOne: false
            referencedRelation: "vistorias"
            referencedColumns: ["id"]
          },
        ]
      }
      vistorias: {
        Row: {
          assinado_por_corretor_em: string | null
          assinado_por_inquilino_em: string | null
          contrato_id: string
          corretor_id: string
          created_at: string
          data_vistoria: string | null
          id: string
          observacoes_gerais: string | null
          org_id: string | null
          status: string
          tipo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assinado_por_corretor_em?: string | null
          assinado_por_inquilino_em?: string | null
          contrato_id: string
          corretor_id: string
          created_at?: string
          data_vistoria?: string | null
          id?: string
          observacoes_gerais?: string | null
          org_id?: string | null
          status?: string
          tipo: string
          updated_at?: string
        }
        Update: {
          assinado_por_corretor_em?: string | null
          assinado_por_inquilino_em?: string | null
          contrato_id?: string
          corretor_id?: string
          created_at?: string
          data_vistoria?: string | null
          id?: string
          observacoes_gerais?: string | null
          org_id?: string | null
          status?: string
          tipo?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vistorias_contrato_id_fkey"
            columns: ["contrato_id"]
            isOneToOne: false
            referencedRelation: "contratos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vistorias_corretor_id_fkey"
            columns: ["corretor_id"]
            isOneToOne: false
            referencedRelation: "corretores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vistorias_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_mensagens: {
        Row: {
          conteudo: string | null
          created_at: string
          direcao: string
          erro: string | null
          id: string
          imovel_id: string | null
          match_id: string | null
          modelo: string | null
          solicitacao_id: string | null
          status: string | null
          telefone: string
          wa_message_id: string | null
        }
        ComputedFields: never
        Insert: {
          conteudo?: string | null
          created_at?: string
          direcao: string
          erro?: string | null
          id?: string
          imovel_id?: string | null
          match_id?: string | null
          modelo?: string | null
          solicitacao_id?: string | null
          status?: string | null
          telefone: string
          wa_message_id?: string | null
        }
        Update: {
          conteudo?: string | null
          created_at?: string
          direcao?: string
          erro?: string | null
          id?: string
          imovel_id?: string | null
          match_id?: string | null
          modelo?: string | null
          solicitacao_id?: string | null
          status?: string | null
          telefone?: string
          wa_message_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_mensagens_imovel_id_fkey"
            columns: ["imovel_id"]
            isOneToOne: false
            referencedRelation: "imoveis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_mensagens_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "whatsapp_mensagens_solicitacao_id_fkey"
            columns: ["solicitacao_id"]
            isOneToOne: false
            referencedRelation: "solicitacoes"
            referencedColumns: ["id"]
          },
        ]
      }
      whatsapp_optout: {
        Row: {
          created_at: string
          telefone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          telefone: string
        }
        Update: {
          created_at?: string
          telefone?: string
        }
        Relationships: []
      }
    }
    Views: {
      pessoas_papeis: {
        Row: {
          org_id: string | null
          origem: string | null
          papel: string | null
          pessoa_id: string | null
          registro_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      aceitar_convite: { Args: { p_token: string }; Returns: Json }
      comissao_cancelar: { Args: { p_id: string }; Returns: undefined }
      comissao_conferir: { Args: { p_id: string }; Returns: undefined }
      comissao_definir_regra: {
        Args: {
          p_captador?: number
          p_imobiliaria?: number
          p_modelo: string
          p_vendedor?: number
        }
        Returns: undefined
      }
      comissao_gerar: { Args: { p_negociacao: string }; Returns: number }
      comissao_informar: {
        Args: {
          p_id: string
          p_origem: string
          p_percentual: number
          p_valor: number
        }
        Returns: undefined
      }
      comissao_marcar_paga: { Args: { p_id: string }; Returns: undefined }
      comissao_reabrir: { Args: { p_id: string }; Returns: undefined }
      conta_salvar: {
        Args: {
          p_ativa?: boolean
          p_id: string
          p_nome: string
          p_saldo_inicial?: number
          p_saldo_inicial_em?: string
          p_tipo?: string
        }
        Returns: string
      }
      equipe_alterar_membro: {
        Args: { p_membro: string; p_papel?: string; p_status?: string }
        Returns: undefined
      }
      equipe_listar: {
        Args: Record<PropertyKey, never>
        Returns: {
          desde: string
          email: string
          eu: boolean
          membro_id: string
          nome: string
          papel: string
          status: string
          usuario_id: string
        }[]
      }
      equipe_renomear: { Args: { p_nome: string }; Returns: undefined }
      equipe_sair: { Args: Record<PropertyKey, never>; Returns: string }
      equipe_transferir_carteira: {
        Args: { p_de: string; p_para: string }
        Returns: Json
      }
      eventos_reconciliar: { Args: Record<PropertyKey, never>; Returns: number }
      eventos_reservar: {
        Args: { p_limite?: number }
        Returns: {
          agregado: string
          agregado_id: string | null
          chave_idempotencia: string
          created_at: string
          id: string
          org_id: string | null
          origem: string
          payload: NonNullable<Json>
          processado_em: string | null
          proxima_tentativa_em: string
          status: string
          tentativas: number
          tipo: string
          ultimo_erro: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "eventos_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      financeiro_contas: {
        Args: { p_ate?: string }
        Returns: {
          ativa: boolean
          entradas: number
          id: string
          nome: string
          principal: boolean
          saidas: number
          saldo: number
          saldo_inicial: number
          saldo_inicial_em: string
          tipo: string
        }[]
      }
      lancamento_cancelar: { Args: { p_id: string }; Returns: undefined }
      lancamento_criar: {
        Args: {
          p_categoria: string
          p_conta?: string
          p_contrato?: string
          p_data: string
          p_descricao: string
          p_pessoa?: string
          p_realizado?: boolean
          p_recorrencia?: string
          p_tipo: string
          p_valor: number
        }
        Returns: string
      }
      lancamento_estornar: {
        Args: { p_id: string; p_motivo: string }
        Returns: string
      }
      lancamento_realizar: {
        Args: {
          p_conta?: string
          p_data?: string
          p_id: string
          p_valor?: number
        }
        Returns: undefined
      }
      lead_bloqueado_plano: {
        Args: {
          m: Omit<
            Database["public"]["Tables"]["matches"]["Row"],
            Database["public"]["Tables"]["matches"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      painel_equipe: { Args: { p_mes: string }; Returns: Json }
      tentativas_esgotadas_plano: {
        Args: {
          m: Omit<
            Database["public"]["Tables"]["matches"]["Row"],
            Database["public"]["Tables"]["matches"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
