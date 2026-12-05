import React, { useState, useEffect } from 'react';
import {
  Zap,
  CheckCircle2,
  ShieldCheck,
  Copy,
  Check,
  CreditCard,
  QrCode,
  Receipt,
  X,
  Lock,
  Sparkles,
  Loader2,
  Clock,
  ArrowRight,
  Crown,
  Building2,
  Store,
  FileText,
  Printer,
  ExternalLink,
  AlertTriangle,
} from 'lucide-react';
import { UserProfile, CreditTransaction, RechargePackage, CommercialPlan, PaymentTransaction, SubscriptionItem } from '../types/index.ts';
import { api } from '../services/api.ts';

interface CreditsViewProps {
  user: UserProfile | null;
  onRefreshUser: () => void;
}

export const CreditsView: React.FC<CreditsViewProps> = ({ user, onRefreshUser }) => {
  const [transactions, setTransactions] = useState<CreditTransaction[]>([]);
  const [billingTab, setBillingTab] = useState<'plans' | 'packages' | 'invoices'>(() => {
    try {
      const saved = typeof window !== 'undefined' ? window.sessionStorage.getItem('credits_initial_tab') : null;
      if (saved === 'invoices' || saved === 'packages' || saved === 'plans') {
        window.sessionStorage.removeItem('credits_initial_tab');
        return saved;
      }
    } catch {}
    return 'plans';
  });

  // Invoices & Subscription Management State
  const [invoices, setInvoices] = useState<PaymentTransaction[]>([]);
  const [subscription, setSubscription] = useState<SubscriptionItem | null>(null);
  const [invoicesStats, setInvoicesStats] = useState<{ totalPaid: number; paidCount: number; pendingCount: number }>({
    totalPaid: 0,
    paidCount: 0,
    pendingCount: 0,
  });
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [selectedInvoiceForReceipt, setSelectedInvoiceForReceipt] = useState<PaymentTransaction | null>(null);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<PaymentTransaction | null>(null);
  const [confirmingInvoicePayment, setConfirmingInvoicePayment] = useState(false);
  const [copiedInvoicePix, setCopiedInvoicePix] = useState(false);
  const [loadingMpRedirect, setLoadingMpRedirect] = useState<string | null>(null);
  const [loadingCheckoutPlanId, setLoadingCheckoutPlanId] = useState<string | null>(null);
  const [loadingCheckoutPkgId, setLoadingCheckoutPkgId] = useState<string | null>(null);

  const [commercialPlans, setCommercialPlans] = useState<CommercialPlan[]>([
    {
      id: 'gratuito',
      name: 'Degustação (Grátis)',
      tag: 'Teste Inicial',
      subtitle: 'Perfeito para você experimentar a qualidade na prática na sua loja.',
      price: 0,
      billingPeriod: 'grátis',
      creditsAmount: 50,
      features: [
        '50 créditos de boas-vindas para testes',
        'Locuções de Ofertas comerciais narradas por IA',
        '1 Loja / 1 Computador',
        'Download imediato dos áudios em MP3',
        'Vinhetas e Sweepers: exclusivo planos Pro',
        'Avisos e Comunicados: exclusivo planos Pro',
        'Upload de áudios e músicas do PC: exclusivo Pro',
        'Transmissão simultânea em vários PCs: não incluso',
      ],
      ctaText: 'Plano Grátis',
      badge: '',
      highlighted: false,
    },
    {
      id: 'pro_varejo',
      name: 'Pro Varejo',
      tag: 'Supermercados',
      subtitle: 'Ideal para mercados que trocam encartes e ofertas de açougue e hortifrúti todo dia.',
      price: 89.9,
      billingPeriod: '/mês',
      creditsAmount: 1500,
      features: [
        '1.500 créditos mensais renovados todo mês',
        '1 Loja / 1 Computador de Transmissão por vez',
        'Proteção inteligente contra transmissões simultâneas',
        'Vinhetas & Sweepers personalizadas 100% liberadas',
        'Avisos Informativos & Utilidade Pública liberados',
        'Upload de Áudios e Músicas MP3 do seu PC liberado',
        'Rádio Web ao Vivo com Auto-Ducking automático',
        'Suporte prioritário via WhatsApp',
      ],
      ctaText: 'Fazer Upgrade para Pro Varejo',
      badge: 'Mais Escolhido',
      highlighted: true,
    },
    {
      id: 'redes_atacarejo',
      name: 'Redes & Atacarejo',
      tag: 'Redes & Filiais',
      subtitle: 'Para redes com múltiplas filiais ou grande volume diário de queimas de estoque.',
      price: 189.9,
      billingPeriod: '/mês',
      creditsAmount: 5000,
      features: [
        '5.000 créditos mensais renovados todo mês',
        'Multi-Lojas: Múltiplas Lojas & Filiais Simultâneas',
        'Transmissão simultânea em vários computadores ao mesmo tempo',
        'Painel de Gestão de Filiais da Rede em tempo real',
        'Programação e campanhas independentes por filial',
        'Vinhetas, Avisos, Uploads e Recursos Pro 100% liberados',
        'Clonagem de voz personalizada da marca (sob demanda)',
        'Gerente de contas e atendimento VIP prioritário',
      ],
      ctaText: 'Fazer Upgrade para Redes & Atacarejo',
      badge: 'Potência Máxima',
      highlighted: false,
    },
  ]);

  const [packages, setPackages] = useState<RechargePackage[]>([
    {
      id: 'pacote-basico',
      name: 'Recarga Básica',
      credits: 300,
      price: 39.9,
      description: 'Aproximadamente 30 locuções comerciais',
      badge: '',
      highlighted: false,
    },
    {
      id: 'pacote-pro',
      name: 'Recarga Pro Varejo',
      credits: 1000,
      price: 89.9,
      description: 'Aproximadamente 100 locuções comerciais',
      badge: 'Melhor Custo-Benefício',
      highlighted: true,
    },
    {
      id: 'pacote-atacado',
      name: 'Recarga Atacarejo',
      credits: 2500,
      price: 179.9,
      description: 'Aproximadamente 250 locuções comerciais',
      badge: '',
      highlighted: false,
    },
  ]);

  // Checkout modal states
  const [selectedPkg, setSelectedPkg] = useState<RechargePackage | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<CommercialPlan | null>(null);
  const [checkoutData, setCheckoutData] = useState<any | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'credit_card' | 'boleto'>('pix');
  const [isInitializingCheckout, setIsInitializingCheckout] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState<boolean>(false);
  const [successCreditsAdded, setSuccessCreditsAdded] = useState<number>(0);
  const [successPlanName, setSuccessPlanName] = useState<string>('');
  const [copiedPix, setCopiedPix] = useState(false);
  const [copiedBoleto, setCopiedBoleto] = useState(false);

  // Credit card form state
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');

  // Top banner success message
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const loadHistory = () => {
    api
      .getCreditsHistory()
      .then((res) => {
        setTransactions(res.transactions);
      })
      .catch(console.warn);
  };

  const loadInvoices = () => {
    setLoadingInvoices(true);
    api
      .getUserInvoices()
      .then((res) => {
        if (res && res.invoices) {
          setInvoices(res.invoices);
          setSubscription(res.subscription || null);
          if (res.stats) setInvoicesStats(res.stats);
        }
      })
      .catch(console.warn)
      .finally(() => setLoadingInvoices(false));
  };

  useEffect(() => {
    loadHistory();
    loadInvoices();

    // Detecção de retorno automático do Mercado Pago
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const paymentStatus = urlParams.get('payment_status') || urlParams.get('collection_status') || urlParams.get('status');
      const tx = urlParams.get('tx') || urlParams.get('external_reference');
      const mpPaymentId = urlParams.get('payment_id') || urlParams.get('collection_id') || undefined;
      if ((paymentStatus === 'success' || paymentStatus === 'approved') && tx) {
        api.confirmCheckout(tx, mpPaymentId).then(res => {
          if (res && (res.approved || res.success)) {
            loadInvoices();
            loadHistory();
            onRefreshUser();
            setSuccessMessage(res.message || '🎉 Pagamento confirmado com sucesso pelo Mercado Pago! Seu plano e créditos foram atualizados.');
            setTimeout(() => setSuccessMessage(null), 9000);
            window.history.replaceState({}, document.title, window.location.pathname);
          }
        }).catch(console.warn);
      } else if ((paymentStatus === 'pending' || paymentStatus === 'in_process') && tx) {
        setSuccessMessage('⏳ Seu pagamento está em processamento no Mercado Pago. Assim que for compensado, seu plano e créditos serão liberados automaticamente.');
        setTimeout(() => setSuccessMessage(null), 9000);
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }

    api
      .getPublicSettings()
      .then((res) => {
        if (res.rechargePackages && res.rechargePackages.length > 0) {
          setPackages(res.rechargePackages);
        }
        if (res.commercialPlans && res.commercialPlans.length > 0) {
          setCommercialPlans(res.commercialPlans);
        }
      })
      .catch(console.warn);
  }, [user?.creditsBalance, user?.plan]);

  // Redirecionamento para o Mercado Pago (Checkout Pro) de uma Fatura
  const handlePayInvoiceWithMercadoPago = async (invoice: PaymentTransaction) => {
    setLoadingMpRedirect(invoice.id);
    try {
      const res = await api.getInvoiceCheckoutUrl(invoice.id);
      if (res && res.checkoutUrl) {
        window.open(res.checkoutUrl, '_blank', 'noopener,noreferrer');
        return;
      }
      alert('Não foi possível gerar o link do Mercado Pago no momento. Tente novamente em instantes.');
    } catch (e: any) {
      console.warn('Falha ao obter link do Mercado Pago:', e);
      alert(e.message || 'Não foi possível conectar ao Mercado Pago. Tente novamente.');
    } finally {
      setLoadingMpRedirect(null);
    }
  };

  // Open Checkout Popup for Recharge Package (Informativo + Redirecionamento ao Mercado Pago)
  const handleOpenCheckout = async (pkg: RechargePackage) => {
    setLoadingCheckoutPkgId(pkg.id);
    setSelectedPkg(pkg);
    setSelectedPlan(null);
    setPaymentSuccess(false);
    setSuccessCreditsAdded(0);
    setCheckoutData(null);
    setIsInitializingCheckout(true);

    try {
      const checkoutRes = await api.createCheckout({
        packageId: pkg.id,
        paymentMethod: 'mercadopago',
      });
      setCheckoutData(checkoutRes);
    } catch (e: any) {
      console.error('Erro ao gerar checkout:', e);
      alert(`Não foi possível iniciar o pagamento no Mercado Pago: ${e.message}`);
      setSelectedPkg(null);
    } finally {
      setIsInitializingCheckout(false);
      setLoadingCheckoutPkgId(null);
    }
  };

  // Open Checkout Popup for Plan Upgrade (Informativo + Redirecionamento ao Mercado Pago)
  const handleOpenPlanCheckout = async (plan: CommercialPlan) => {
    if (plan.price === 0) return;
    setLoadingCheckoutPlanId(plan.id);
    setSelectedPlan(plan);
    setSelectedPkg(null);
    setPaymentSuccess(false);
    setSuccessCreditsAdded(0);
    setCheckoutData(null);
    setIsInitializingCheckout(true);

    try {
      const checkoutRes = await api.createCheckout({
        planId: plan.id,
        paymentMethod: 'mercadopago',
      });
      setCheckoutData(checkoutRes);
    } catch (e: any) {
      console.error('Erro ao gerar checkout de plano:', e);
      alert(`Não foi possível iniciar o pagamento no Mercado Pago: ${e.message}`);
      setSelectedPlan(null);
    } finally {
      setIsInitializingCheckout(false);
      setLoadingCheckoutPlanId(null);
    }
  };

  // Monitora automaticamente a confirmação do Mercado Pago em tempo real
  useEffect(() => {
    if (!checkoutData?.transactionId || paymentSuccess) return;

    const interval = setInterval(async () => {
      try {
        const res = await api.getPaymentStatus(checkoutData.transactionId);
        if (res && res.approved) {
          clearInterval(interval);
          const credits = res.creditsAdded || selectedPlan?.creditsAmount || selectedPkg?.credits || 0;
          setSuccessCreditsAdded(credits);
          setSuccessPlanName(selectedPlan?.name || '');
          setPaymentSuccess(true);
          setSuccessMessage(res.message || 'Pagamento confirmado com sucesso pelo Mercado Pago!');
          setTimeout(() => setSuccessMessage(null), 6000);

          onRefreshUser();
          loadHistory();
          loadInvoices();
        }
      } catch (err) {
        // Silencioso no polling
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [checkoutData?.transactionId, paymentSuccess, selectedPlan, selectedPkg, onRefreshUser]);

  // Switch payment method and update checkout
  const handleChangePaymentMethod = async (method: 'pix' | 'credit_card' | 'boleto') => {
    setPaymentMethod(method);
    if (!selectedPkg && !selectedPlan) return;
    try {
      const payload: any = { paymentMethod: method };
      if (selectedPlan) payload.planId = selectedPlan.id;
      if (selectedPkg) payload.packageId = selectedPkg.id;
      const checkoutRes = await api.createCheckout(payload);
      setCheckoutData(checkoutRes);
    } catch (e) {
      console.warn(e);
    }
  };

  // Confirm payment and credit user account / upgrade plan
  const handleConfirmPayment = async () => {
    if (!checkoutData?.transactionId) return;
    setIsConfirmingPayment(true);

    try {
      const res = await api.confirmCheckout(checkoutData.transactionId);
      if (res && res.success) {
        const credits = res.creditsAdded || selectedPlan?.creditsAmount || selectedPkg?.credits || 0;
        setSuccessCreditsAdded(credits);
        setSuccessPlanName(selectedPlan?.name || '');
        setPaymentSuccess(true);
        setSuccessMessage(res.message);
        setTimeout(() => setSuccessMessage(null), 6000);

        // Refresh user balance and plan in parent view & navigation bar
        onRefreshUser();

        // Refresh transactions table
        loadHistory();
      } else {
        alert(res?.message || 'Pagamento ainda não confirmado pelo Mercado Pago. Aguarde alguns instantes e tente novamente.');
      }
    } catch (e: any) {
      alert(e.message || 'Pagamento ainda não confirmado pelo Mercado Pago. Se você já pagou no seu banco, aguarde alguns instantes para a compensação e tente novamente.');
    } finally {
      setIsConfirmingPayment(false);
    }
  };

  const handleCopyPix = () => {
    if (checkoutData?.pixCopiaECola) {
      navigator.clipboard.writeText(checkoutData.pixCopiaECola);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2500);
    }
  };

  const handleCopyBoleto = () => {
    if (checkoutData?.boletoCode) {
      navigator.clipboard.writeText(checkoutData.boletoCode);
      setCopiedBoleto(true);
      setTimeout(() => setCopiedBoleto(false), 2500);
    }
  };

  const handleCloseModal = () => {
    setSelectedPkg(null);
    setSelectedPlan(null);
    setCheckoutData(null);
    setPaymentSuccess(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 space-y-4 sm:space-y-8 animate-in fade-in">
      {/* Header */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 text-xs font-semibold mb-2">
          <Zap className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
          <span>Gestão de Créditos & Consumo</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#142B4A]">
          Planos e Saldo de Créditos
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          De 1 a 5 produtos o consumo é de 10 créditos (a partir do 5º produto, +2 créditos por produto adicional). Adicione créditos avulsos com liberação instantânea via Pix ou Cartão.
        </p>
      </div>

      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl text-xs sm:text-sm flex items-center gap-2 animate-in fade-in shadow-sm">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span className="font-medium">{successMessage}</span>
        </div>
      )}

      {/* Current Balance Banner */}
      <div className="bg-gradient-to-r from-[#142B4A] via-blue-900 to-indigo-950 text-white rounded-3xl p-5 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5 sm:gap-6 shadow-xl relative overflow-hidden">
        <div>
          <span className="text-xs uppercase font-bold tracking-wider text-blue-200">
            Saldo Atual Disponível
          </span>
          <div className="text-4xl sm:text-5xl font-extrabold mt-1 flex items-baseline gap-2">
            <span>{user?.creditsBalance ?? 0}</span>
            <span className="text-lg font-normal text-blue-300">créditos</span>
          </div>
          <p className="text-xs text-blue-200 mt-2">
            Equivalente a cerca de <strong>{Math.floor((user?.creditsBalance ?? 0) / 5)}</strong> locuções completas de encartes de ofertas em áudio de estúdio.
          </p>
        </div>

        {/* Current Plan Indicator & Switch Button */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 bg-white/10 backdrop-blur-md p-4 rounded-2xl border border-white/15">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-amber-300 flex items-center gap-1">
              <Crown className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              <span>Plano Atual da Sua Conta</span>
            </span>
            <h3 className="text-lg font-black text-white mt-0.5">
              {user?.plan === 'redes_atacarejo'
                ? 'Redes & Atacarejo'
                : user?.plan === 'pro_varejo'
                ? 'Pro Varejo'
                : 'Degustação (Grátis)'}
            </h3>
            <span className="text-[11px] text-blue-200">
              {user?.plan === 'redes_atacarejo'
                ? 'Múltiplas lojas simultâneas • 5.000 créditos'
                : user?.plan === 'pro_varejo'
                ? '1 Computador • 1.500 créditos/mês'
                : '50 créditos de teste • Recursos básicos'}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setBillingTab('plans')}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-zinc-950 font-black text-xs shadow-md transition cursor-pointer flex items-center gap-1.5 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Alterar Plano / Upgrade</span>
          </button>
        </div>
      </div>

      {/* Tabs Selector: Planos de Assinatura vs Recargas Avulsas */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setBillingTab('plans')}
          className={`px-4 sm:px-5 py-2.5 rounded-2xl font-black text-xs sm:text-sm transition cursor-pointer flex items-center gap-2 ${
            billingTab === 'plans'
              ? 'bg-[#142B4A] text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Crown className="w-4 h-4 text-amber-400" />
          <span>Planos de Assinatura Mensal</span>
        </button>

        <button
          type="button"
          onClick={() => setBillingTab('packages')}
          className={`px-4 sm:px-5 py-2.5 rounded-2xl font-black text-xs sm:text-sm transition cursor-pointer flex items-center gap-2 ${
            billingTab === 'packages'
              ? 'bg-[#142B4A] text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
          <span>Pacotes de Recarga Avulsa</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setBillingTab('invoices');
            loadInvoices();
          }}
          className={`px-4 sm:px-5 py-2.5 rounded-2xl font-black text-xs sm:text-sm transition cursor-pointer flex items-center gap-2 ${
            billingTab === 'invoices'
              ? 'bg-[#142B4A] text-white shadow-md'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <Receipt className="w-4 h-4 text-emerald-500" />
          <span>Minhas Faturas & Assinatura</span>
          {invoices.length > 0 && (
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
              invoicesStats.pendingCount > 0 ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'
            }`}>
              {invoicesStats.pendingCount > 0 ? `${invoicesStats.pendingCount} pendente` : invoices.length}
            </span>
          )}
        </button>
      </div>

      {/* TAB 1: PLANOS DE ASSINATURA */}
      {billingTab === 'plans' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                <Crown className="w-5 h-5 text-amber-500" />
                <span>Escolha ou Altere o Seu Plano de Assinatura</span>
              </h2>
              <p className="text-xs text-slate-500">
                O pagamento é processado via Pix ou Cartão. Os créditos mensais e recursos do novo plano são liberados no mesmo instante.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {commercialPlans.map((plan) => {
              const isCurrent =
                user?.plan === plan.id ||
                (user?.plan === 'gratuito' && (plan.id === 'gratuito' || plan.id === 'degustacao'));
              const isPro = plan.id === 'pro_varejo';
              const isHigh = isPro || plan.highlighted;

              return (
                <div
                  key={plan.id}
                  className={`bg-white rounded-3xl p-6 flex flex-col justify-between relative transition hover:shadow-xl ${
                    isCurrent
                      ? 'border-2 border-slate-400 shadow-md ring-4 ring-slate-100'
                      : isHigh
                      ? 'border-2 border-orange-500 shadow-lg ring-4 ring-orange-500/10'
                      : 'border border-slate-200 shadow-sm'
                  }`}
                >
                  {/* Badge */}
                  {isCurrent ? (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-slate-700 text-white text-[10px] font-black uppercase tracking-wider rounded-full shadow-sm">
                      Seu Plano Atual
                    </div>
                  ) : plan.badge ? (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-3 py-1 bg-gradient-to-r from-orange-500 to-amber-500 text-zinc-950 text-[10px] font-black uppercase tracking-wider rounded-full shadow-md">
                      {plan.badge}
                    </div>
                  ) : null}

                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-orange-600">
                      {plan.tag || plan.name}
                    </span>
                    <h3 className="text-2xl font-black text-slate-900 mt-1">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed min-h-[36px]">
                      {plan.subtitle}
                    </p>

                    {/* Price Formatted */}
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <div className="flex items-baseline gap-1">
                        {plan.price === 0 ? (
                          <span className="text-3xl sm:text-4xl font-extrabold text-slate-900">Grátis</span>
                        ) : (
                          <>
                            <span className="text-3xl sm:text-4xl font-extrabold text-slate-900">
                              R$ {Number(plan.price).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                            <span className="text-xs text-slate-400 font-medium">{plan.billingPeriod || '/mês'}</span>
                          </>
                        )}
                      </div>
                      {plan.price > 0 && (
                        <p className="text-xs text-orange-600 font-bold mt-1 tracking-wide">
                          Apenas R$ {(Number(plan.price) / 30).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} por dia
                        </p>
                      )}
                    </div>

                    {/* Credits Included Pill */}
                    <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-orange-50 border border-orange-200 text-orange-800 text-xs font-bold w-full justify-center">
                      <Zap className="w-3.5 h-3.5 fill-orange-500 text-orange-500 shrink-0" />
                      <span>{plan.creditsAmount.toLocaleString('pt-BR')} créditos {plan.price === 0 ? 'iniciais' : '/mês'}</span>
                    </div>

                    {/* Detailed Features List */}
                    <div className="mt-5 space-y-2.5 text-xs">
                      {plan.features.map((feat, i) => {
                        const isBlocked = feat.startsWith('❌') || feat.includes('exclusivo') || feat.includes('não incluso');
                        const cleanFeat = feat.replace(/^✅\s*|^❌\s*/, '');

                        return (
                          <div key={i} className="flex items-start gap-2 leading-relaxed">
                            {isBlocked ? (
                              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            )}
                            <span className={isBlocked ? 'text-slate-400 line-through' : 'text-slate-700'}>
                              {cleanFeat}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Button Action */}
                  <div className="mt-6 pt-4 border-t border-slate-100">
                    {isCurrent ? (
                      <div className="w-full py-3.5 rounded-xl bg-slate-100 text-slate-500 font-bold text-xs text-center border border-slate-200 cursor-default">
                        Plano Ativo no Momento
                      </div>
                    ) : plan.price === 0 ? (
                      <div className="w-full py-3.5 rounded-xl bg-slate-100 text-slate-400 font-bold text-xs text-center">
                        Degustação Gratuita
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={loadingCheckoutPlanId === plan.id}
                        onClick={() => handleOpenPlanCheckout(plan)}
                        className={`w-full py-3.5 font-black rounded-xl text-xs sm:text-sm transition cursor-pointer flex items-center justify-center gap-2 shadow-sm ${
                          isHigh
                            ? 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-zinc-950 shadow-orange-500/25'
                            : 'bg-[#142B4A] hover:bg-[#1a3760] text-white'
                        }`}
                      >
                        {loadingCheckoutPlanId === plan.id ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Conectando ao Mercado Pago...</span>
                          </>
                        ) : (
                          <>
                            <CreditCard className="w-4 h-4" />
                            <span>Fazer Upgrade para {plan.name.replace(/\s*\(.*?\)/, '')}</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: PACOTES DE RECARGA AVULSA */}
      {billingTab === 'packages' && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Pacotes de Recarga Imediata
              </h2>
              <p className="text-xs text-slate-500">
                Precisa de créditos adicionais sem alterar sua mensalidade? Escolha um pacote avulso e pague via Pix ou Cartão.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {packages.map((pkg) => {
              const isHigh = pkg.highlighted || Boolean(pkg.badge);
              const formattedPrice = Number(pkg.price || 0).toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              });

              return (
                <div
                  key={pkg.id}
                  className={`bg-white rounded-3xl p-6 flex flex-col justify-between relative transition hover:shadow-lg ${
                    isHigh ? 'border-2 border-blue-600 shadow-md ring-4 ring-blue-500/10' : 'border border-slate-200 shadow-sm'
                  }`}
                >
                  {pkg.badge && (
                    <div className="absolute -top-3.5 right-6 px-3 py-1 bg-gradient-to-r from-blue-600 to-indigo-600 text-white text-[10px] font-extrabold rounded-full uppercase tracking-wider shadow-sm">
                      {pkg.badge}
                    </div>
                  )}
                  <div>
                    <span className={`text-xs font-bold uppercase tracking-wider ${isHigh ? 'text-blue-600' : 'text-slate-400'}`}>
                      {pkg.name}
                    </span>
                    <h3 className="text-2xl font-black text-slate-900 mt-1">
                      {pkg.credits.toLocaleString('pt-BR')} Créditos
                    </h3>
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">{pkg.description}</p>
                    
                    {/* Price Formatted with 2 decimals */}
                    <div className="mt-4 flex items-baseline gap-1">
                      <span className="text-3xl sm:text-4xl font-extrabold text-slate-900">
                        R$ {formattedPrice}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">pagamento único</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={loadingCheckoutPkgId === pkg.id}
                    onClick={() => handleOpenCheckout(pkg)}
                    className={`mt-6 w-full py-3.5 font-bold rounded-xl text-xs sm:text-sm transition cursor-pointer flex items-center justify-center gap-2 shadow-sm ${
                      isHigh
                        ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-blue-500/25 hover:shadow-blue-500/40'
                        : 'bg-[#142B4A] hover:bg-[#1a3760] text-white'
                    }`}
                  >
                    {loadingCheckoutPkgId === pkg.id ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Conectando ao Mercado Pago...</span>
                      </>
                    ) : (
                      <>
                        <CreditCard className="w-4 h-4" />
                        <span>Adicionar {pkg.credits.toLocaleString('pt-BR')} Créditos</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: MINHAS FATURAS & ASSINATURA */}
      {billingTab === 'invoices' && (() => {
        const pendingRenewalInvoice = invoices.find(i => i.status === 'pending' && i.type === 'subscription');
        const daysToDueDate = pendingRenewalInvoice?.dueDate
          ? Math.ceil((new Date(pendingRenewalInvoice.dueDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
          : null;

        return (
        <div className="space-y-6">
          {/* Alerta de Fatura Gerada (10 dias antes do vencimento) */}
          {pendingRenewalInvoice && (
            <div className="p-5 sm:p-6 bg-gradient-to-r from-amber-500/15 via-orange-500/15 to-red-500/15 border-2 border-amber-500/50 rounded-3xl shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in slide-in-from-top-4">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-11 h-11 rounded-2xl bg-amber-500 text-zinc-950 flex items-center justify-center font-black shadow-lg shadow-amber-500/20 shrink-0">
                  <AlertTriangle className="w-6 h-6 text-zinc-950" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-700 border border-amber-500/30">
                      Fatura de Renovação Disponível
                    </span>
                    {daysToDueDate !== null && (
                      <span className="text-xs font-extrabold text-amber-800">
                        {daysToDueDate > 0 ? `Vence em ${daysToDueDate} ${daysToDueDate === 1 ? 'dia' : 'dias'}` : daysToDueDate === 0 ? 'Vence Hoje!' : 'Vencida'}
                      </span>
                    )}
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900 mt-1">
                    Sua fatura do plano {pendingRenewalInvoice.itemName || 'Mensal'} no valor de R$ {Number(pendingRenewalInvoice.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })} já está gerada!
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {pendingRenewalInvoice.dueDate ? `Vencimento em ${new Date(pendingRenewalInvoice.dueDate).toLocaleDateString('pt-BR')}. ` : ''}
                    Efetue o pagamento pelo Mercado Pago (PIX, Cartão de Crédito ou Boleto) para garantir a renovação automática e o crédito de +{(pendingRenewalInvoice.creditsAdded || pendingRenewalInvoice.creditsAmount || 1500).toLocaleString('pt-BR')} créditos.
                  </p>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-2.5 shrink-0 self-stretch sm:self-auto">
                <button
                  type="button"
                  onClick={() => setSelectedInvoiceForPayment(pendingRenewalInvoice)}
                  className="w-full sm:w-auto px-6 py-3.5 bg-gradient-to-r from-[#009ee3] to-[#0082ba] hover:from-[#008cd0] hover:to-[#0074a6] text-white font-black rounded-2xl text-xs sm:text-sm shadow-xl shadow-blue-500/25 transition cursor-pointer flex items-center justify-center gap-2"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>Pagar no Mercado Pago (PIX, Cartão ou Boleto)</span>
                </button>
              </div>
            </div>
          )}

          {/* Card: Assinatura Atual do Lojista */}
          <div className="bg-gradient-to-br from-[#142B4A] via-[#10223b] to-[#0a1628] rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-blue-900/50 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-3 py-1 rounded-full border border-amber-400/20">
                  Sua Assinatura Atual
                </span>
                <h2 className="text-2xl sm:text-3xl font-black mt-2">
                  {subscription?.planName || (user?.plan === 'redes_atacarejo' ? 'Redes & Atacarejo' : user?.plan === 'pro_varejo' ? 'Pro Varejo' : 'Degustação (Grátis)')}
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  {user?.companyName ? `Assinatura vinculada ao ${user.companyName}` : 'Plano de locução e rádio web comercial'}
                </p>
              </div>

              <div className="sm:text-right">
                <span className="text-3xl font-black text-white">
                  R$ {Number(subscription?.amount ?? (user?.plan === 'redes_atacarejo' ? 189.9 : user?.plan === 'pro_varejo' ? 89.9 : 0)).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
                <span className="text-xs text-slate-300 ml-1">/mês</span>
                <div className="mt-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    {subscription?.status === 'active' ? 'Assinatura Ativa' : user?.plan !== 'gratuito' ? 'Ativa' : 'Plano Gratuito'}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-white/10 text-xs">
              <div>
                <span className="text-slate-400 block">Créditos por Renovação:</span>
                <span className="text-sm font-extrabold text-amber-400">
                  +{user?.plan === 'redes_atacarejo' ? '5.000' : user?.plan === 'pro_varejo' ? '1.500' : '50'} créditos/mês
                </span>
              </div>
              <div>
                <span className="text-slate-400 block">Próxima Renovação:</span>
                <span className="text-sm font-extrabold text-white">
                  {subscription?.currentPeriodEnd ? new Date(subscription.currentPeriodEnd).toLocaleDateString('pt-BR') : 'Renovação Mensal Automática'}
                </span>
              </div>
              <div className="sm:text-right flex items-center sm:justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBillingTab('plans')}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-400 hover:to-amber-400 text-zinc-950 font-black text-xs transition cursor-pointer"
                >
                  Alterar Plano / Upgrade
                </button>
              </div>
            </div>
          </div>

          {/* Cards de Métricas Rápidas */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-500 font-bold uppercase">Total Faturado & Pago</span>
              <div className="text-2xl font-black text-emerald-700">
                R$ {Number(invoicesStats.totalPaid || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </div>
              <span className="text-[11px] text-slate-400">{invoicesStats.paidCount} fatura(s) paga(s)</span>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-500 font-bold uppercase">Faturas Pendentes</span>
              <div className={`text-2xl font-black ${invoicesStats.pendingCount > 0 ? 'text-amber-600' : 'text-slate-700'}`}>
                {invoicesStats.pendingCount}
              </div>
              <span className="text-[11px] text-slate-400">
                {invoicesStats.pendingCount > 0 ? 'Aguardando pagamento PIX' : 'Em dia (nenhuma fatura pendente)'}
              </span>
            </div>
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-1">
              <span className="text-xs text-slate-500 font-bold uppercase">Histórico de Faturas</span>
              <div className="text-2xl font-black text-slate-900">
                {invoices.length}
              </div>
              <span className="text-[11px] text-slate-400">Faturas emitidas registradas</span>
            </div>
          </div>

          {/* Tabela de Faturas */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>Histórico de Faturas & Comprovantes</span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                    {invoices.length} faturas
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  Gerencie todas as faturas geradas, acompanhe comprovantes e pague pendências via PIX.
                </p>
              </div>

              <button
                type="button"
                onClick={loadInvoices}
                disabled={loadingInvoices}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 transition cursor-pointer self-start sm:self-auto"
              >
                {loadingInvoices ? 'Atualizando...' : 'Atualizar Faturas'}
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Fatura</th>
                    <th className="py-3 px-4">Descrição / Plano</th>
                    <th className="py-3 px-4">Emissão</th>
                    <th className="py-3 px-4">Vencimento</th>
                    <th className="py-3 px-4">Método</th>
                    <th className="py-3 px-4">Valor</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-400">
                        Nenhuma fatura registrada ainda na sua conta.
                      </td>
                    </tr>
                  ) : (
                    invoices.map((inv) => {
                      const isApproved = inv.status === 'approved';
                      const isPending = inv.status === 'pending';

                      return (
                        <tr key={inv.id} className="hover:bg-slate-50/60 transition">
                          <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                            #{inv.id.replace(/^pay-tx-/, '').replace(/^SUB-/, '')}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-900 block">
                              {inv.itemName || inv.description}
                            </span>
                            {(inv.creditsAdded || inv.creditsAmount) ? (
                              <span className="text-[11px] font-bold text-emerald-600 block">
                                +{(inv.creditsAdded || inv.creditsAmount)?.toLocaleString('pt-BR')} créditos
                              </span>
                            ) : null}
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 font-mono">
                            {inv.createdAt ? new Date(inv.createdAt).toLocaleDateString('pt-BR') : '-'}
                          </td>
                          <td className="py-3.5 px-4 font-mono">
                            {inv.dueDate ? (
                              <div>
                                <span className="font-bold text-slate-800">{new Date(inv.dueDate).toLocaleDateString('pt-BR')}</span>
                                {isPending && (() => {
                                  const diffDays = Math.ceil((new Date(inv.dueDate!).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                                  if (diffDays > 0 && diffDays <= 10) {
                                    return <span className="block text-[10px] font-bold text-amber-600">Vence em {diffDays} {diffDays === 1 ? 'dia' : 'dias'}</span>;
                                  } else if (diffDays === 0) {
                                    return <span className="block text-[10px] font-extrabold text-red-600">Vence hoje!</span>;
                                  } else if (diffDays < 0) {
                                    return <span className="block text-[10px] font-extrabold text-red-600">Vencida</span>;
                                  }
                                  return null;
                                })()}
                              </div>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-slate-700">
                            {(inv.method === 'pix' || inv.paymentMethod === 'pix')
                              ? '⚡ PIX (Mercado Pago)'
                              : (inv.method === 'boleto' || inv.paymentMethod === 'boleto')
                              ? '📄 Boleto (Mercado Pago)'
                              : (inv.method === 'credit_card' || inv.paymentMethod === 'credit_card')
                              ? '💳 Cartão (Mercado Pago)'
                              : '🛡️ Mercado Pago'}
                          </td>
                          <td className="py-3.5 px-4 font-black text-slate-900">
                            R$ {Number(inv.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider ${
                                isApproved
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : isPending
                                  ? 'bg-amber-100 text-amber-800 border border-amber-200 animate-pulse'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {isApproved ? 'Paga' : isPending ? 'Pendente' : 'Cancelada'}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {isPending && (
                              <div className="flex items-center justify-end gap-1.5 flex-nowrap">
                                <button
                                  type="button"
                                  onClick={() => setSelectedInvoiceForPayment(inv)}
                                  className="px-3 py-1.5 bg-[#009ee3] hover:bg-[#0082ba] text-white rounded-xl font-black text-xs transition cursor-pointer shadow-sm inline-flex items-center gap-1.5 shrink-0"
                                  title="Pagar no Mercado Pago (PIX, Cartão ou Boleto)"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>Pagar Fatura</span>
                                </button>
                              </div>
                            )}

                            {isApproved && (
                              <button
                                type="button"
                                onClick={() => setSelectedInvoiceForReceipt(inv)}
                                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl font-bold text-xs transition cursor-pointer inline-flex items-center gap-1.5"
                              >
                                <Receipt className="w-3.5 h-3.5 text-slate-500" />
                                <span>Ver Recibo</span>
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        );
      })()}

      {/* Credit Transactions Ledger */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">Extrato Detalhado de Consumo</h3>
            <p className="text-xs text-slate-500">Histórico de recargas pagas e deduções de locuções geradas.</p>
          </div>
          <span className="text-xs font-semibold text-slate-400">
            {transactions.length} registros
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 font-bold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Data</th>
                <th className="py-3 px-4">Operação / Descrição</th>
                <th className="py-3 px-4">Tipo</th>
                <th className="py-3 px-4 text-right">Créditos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-slate-400">
                    Nenhuma movimentação de créditos registrada ainda.
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => {
                  const isDebit = tx.type === 'debit';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-3 px-4 text-slate-500 font-mono">
                        {new Date(tx.createdAt).toLocaleString('pt-BR')}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-800">
                        {tx.description}
                      </td>
                      <td className="py-3 px-4 capitalize">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            isDebit
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          }`}
                        >
                          {isDebit ? 'Débito' : 'Crédito'}
                        </span>
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-extrabold ${
                          isDebit ? 'text-rose-600' : 'text-emerald-600'
                        }`}
                      >
                        {isDebit ? `-${tx.amount}` : `+${tx.amount}`}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CHECKOUT & PAYMENT MODAL */}
      {(selectedPkg || selectedPlan) && (
        <div className="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in">
          <div className="bg-white w-full max-w-xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden relative my-auto animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="p-5 sm:p-6 bg-gradient-to-r from-[#142B4A] to-blue-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 flex items-center justify-center">
                  {selectedPlan ? <Crown className="w-5 h-5 text-amber-400" /> : <CreditCard className="w-5 h-5 text-amber-400" />}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black leading-tight">
                    {selectedPlan ? 'Upgrade de Plano de Assinatura' : 'Pagamento & Liberação de Créditos'}
                  </h3>
                  <p className="text-xs text-blue-200">
                    {selectedPlan
                      ? 'Após confirmação do pagamento, seu plano e créditos são atualizados na hora.'
                      : 'Após confirmação do pagamento, os créditos caem na sua conta imediatamente.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModal}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 sm:p-6 space-y-5">
              {paymentSuccess ? (
                /* SUCCESS STATE */
                <div className="py-6 text-center space-y-4">
                  <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                    {selectedPlan ? <Sparkles className="w-10 h-10 stroke-[2.5]" /> : <CheckCircle2 className="w-10 h-10 stroke-[2.5]" />}
                  </div>
                  <div>
                    <span className="text-xs uppercase font-extrabold tracking-wider text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                      {selectedPlan ? 'Upgrade Concluído com Sucesso!' : 'Pagamento Aprovado Instantaneamente'}
                    </span>
                    <h4 className="text-2xl font-black text-slate-900 mt-2">
                      {selectedPlan
                        ? `Parabéns! Você agora é ${successPlanName || selectedPlan.name}!`
                        : `+${successCreditsAdded.toLocaleString('pt-BR')} Créditos Adicionados!`}
                    </h4>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                      {selectedPlan
                        ? `+${successCreditsAdded.toLocaleString('pt-BR')} créditos mensais foram adicionados e todos os recursos do plano já estão desbloqueados na sua conta.`
                        : 'Seu saldo foi atualizado com sucesso. Você já pode gerar dezenas de locuções de ofertas profissionais.'}
                    </p>
                  </div>

                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl max-w-xs mx-auto text-left space-y-1">
                    <div className="text-[11px] font-bold text-slate-400 uppercase">Novo Saldo Total</div>
                    <div className="text-2xl font-extrabold text-blue-900">
                      {(user?.creditsBalance ?? 0) + successCreditsAdded} créditos
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-2xl text-xs sm:text-sm transition cursor-pointer shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2"
                  >
                    <span>Concluir & Aproveitar Recursos</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : isInitializingCheckout ? (
                /* LOADING STATE */
                <div className="py-12 text-center space-y-3">
                  <Loader2 className="w-10 h-10 animate-spin text-blue-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-700">Preparando ambiente seguro do Mercado Pago...</p>
                  <p className="text-xs text-slate-400">Gerando seu link oficial de pagamento (PIX, Cartão ou Boleto)...</p>
                </div>
              ) : (
                /* CHECKOUT FORM */
                <>
                  {/* Selected Item Banner (Plan or Package) */}
                  {selectedPlan ? (
                    <div className="bg-gradient-to-r from-orange-50 to-amber-50 rounded-2xl p-4 border border-orange-200 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-black text-orange-600">Upgrade de Plano</span>
                        <h4 className="text-base font-black text-slate-900">{selectedPlan.name}</h4>
                        <p className="text-xs text-slate-500">{selectedPlan.subtitle}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-2xl font-black text-orange-600">
                          R$ {Number(selectedPlan.price || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          <span className="text-xs font-normal text-slate-500">{selectedPlan.billingPeriod || '/mês'}</span>
                        </div>
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full mt-1">
                          <Zap className="w-3 h-3 fill-emerald-600" />
                          <span>+{selectedPlan.creditsAmount.toLocaleString('pt-BR')} créditos/mês</span>
                        </div>
                      </div>
                    </div>
                  ) : selectedPkg ? (
                    <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] uppercase font-bold text-slate-400">Pacote Selecionado</span>
                        <h4 className="text-sm font-bold text-slate-900">{selectedPkg.name}</h4>
                        <p className="text-xs text-slate-500">{selectedPkg.description}</p>
                      </div>
                      <div className="text-right">
                        <div className="text-xl font-extrabold text-blue-900">
                          R$ {Number(selectedPkg.price || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </div>
                        <div className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                          <Zap className="w-3 h-3 fill-emerald-600" />
                          <span>+{selectedPkg.credits.toLocaleString('pt-BR')} créditos</span>
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Informativo de Condições de Pagamento (Gerenciado 100% pelo Mercado Pago) */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-slate-700 uppercase tracking-wider">
                        Condições de Pagamento no Mercado Pago
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                        <ShieldCheck className="w-3 h-3" />
                        Ambiente 100% Seguro
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between">
                        <div className="flex items-center justify-between w-full mb-1.5">
                          <QrCode className="w-4 h-4 text-emerald-600" />
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                            Imediato
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-slate-900">PIX</span>
                        <span className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          QR Code e Copia e Cola gerados direto no Mercado Pago.
                        </span>
                      </div>

                      <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between">
                        <div className="flex items-center justify-between w-full mb-1.5">
                          <CreditCard className="w-4 h-4 text-blue-600" />
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                            Na Hora
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-slate-900">Cartão de Crédito</span>
                        <span className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          Aprovação imediata com opções de parcelamento.
                        </span>
                      </div>

                      <div className="p-3 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col justify-between">
                        <div className="flex items-center justify-between w-full mb-1.5">
                          <Receipt className="w-4 h-4 text-amber-600" />
                          <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-amber-100 text-amber-800">
                            Bancário
                          </span>
                        </div>
                        <span className="text-xs font-extrabold text-slate-900">Boleto Bancário</span>
                        <span className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                          Compensação em até 1 dia útil com liberação automática.
                        </span>
                      </div>
                    </div>

                    {/* Aviso Informativo de Redirecionamento */}
                    <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 space-y-1.5">
                      <div className="flex items-center gap-2 text-xs font-extrabold text-blue-950">
                        <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>Pagamento Gerenciado Diretamente pelo Mercado Pago</span>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed">
                        Ao clicar em <strong>Fazer Pagamento no Mercado Pago</strong>, você será direcionado para a plataforma oficial do <strong>Mercado Pago</strong>, onde poderá escolher entre <strong>PIX (QR Code gerado lá)</strong>, <strong>Cartão de Crédito</strong> ou <strong>Boleto</strong>. Assim que o Mercado Pago confirmar o pagamento, seu plano e créditos serão liberados automaticamente.
                      </p>
                    </div>
                  </div>

                  {/* Ações de Redirecionamento e Verificação */}
                  <div className="space-y-2.5 pt-1">
                    {checkoutData?.checkoutUrl ? (
                      <a
                        href={checkoutData.checkoutUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-full py-4 bg-gradient-to-r from-[#009ee3] to-[#007eb5] hover:from-[#008cd0] hover:to-[#006fa1] text-white font-black rounded-2xl text-sm transition cursor-pointer shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2 text-center"
                      >
                        <ExternalLink className="w-4 h-4" />
                        <span>Fazer Pagamento no Mercado Pago ➔</span>
                      </a>
                    ) : (
                      <div className="w-full py-3.5 bg-slate-100 text-slate-500 font-bold rounded-2xl text-xs text-center">
                        Gerando link seguro do Mercado Pago...
                      </div>
                    )}

                    <div className="flex items-center justify-center gap-2 text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-xl p-2.5">
                      <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping shrink-0" />
                      <span>Aguardando confirmação automática do Mercado Pago após a conclusão do pagamento.</span>
                    </div>

                    <button
                      type="button"
                      onClick={handleConfirmPayment}
                      disabled={isConfirmingPayment}
                      className="w-full py-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-bold rounded-2xl text-xs transition cursor-pointer flex items-center justify-center gap-2"
                    >
                      {isConfirmingPayment ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          <span>Consultando confirmação no Mercado Pago...</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Já realizei o pagamento no Mercado Pago — Verificar Liberação</span>
                        </>
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE RECIBO / COMPROVANTE OFICIAL DA FATURA */}
      {selectedInvoiceForReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Recibo */}
            <div className="px-6 py-5 bg-[#142B4A] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-orange-500 to-amber-500 flex items-center justify-center text-zinc-950 font-black">
                  <Receipt className="w-5 h-5 text-zinc-950" />
                </div>
                <div>
                  <h3 className="font-black text-lg">Comprovante de Pagamento</h3>
                  <p className="text-xs text-slate-300">SuperLocução Varejo IA • Documento de Quitação</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoiceForReceipt(null)}
                className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Corpo do Recibo */}
            <div className="p-6 space-y-5 text-xs text-slate-700 max-h-[80vh] overflow-y-auto">
              {/* Badge de Confirmação */}
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  <div>
                    <span className="font-extrabold text-emerald-950 text-sm block">FATURA PAGA & LIQUIDADA</span>
                    <span className="text-[11px] text-emerald-700 block">Créditos liberados em conta imediatamente</span>
                  </div>
                </div>
                <span className="text-xs font-mono font-bold text-emerald-800">
                  #{selectedInvoiceForReceipt.id.replace(/^pay-tx-/, '').replace(/^SUB-/, '')}
                </span>
              </div>

              {/* Informações da Loja e Cliente */}
              <div className="space-y-2 border-b border-slate-100 pb-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Dados do Lojista
                </span>
                <div className="flex justify-between">
                  <span className="text-slate-500">Supermercado:</span>
                  <span className="font-bold text-slate-900">
                    {selectedInvoiceForReceipt.companyName || user?.companyName || 'Supermercado'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Responsável:</span>
                  <span className="font-bold text-slate-900">
                    {selectedInvoiceForReceipt.userName || user?.name || 'Lojista'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">E-mail:</span>
                  <span className="font-bold text-slate-900">
                    {selectedInvoiceForReceipt.clientEmail || user?.email || '-'}
                  </span>
                </div>
              </div>

              {/* Informações do Item Comprado */}
              <div className="space-y-2 border-b border-slate-100 pb-4">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                  Discriminação do Serviço / Pacote
                </span>
                <div className="flex justify-between">
                  <span className="text-slate-500">Item:</span>
                  <span className="font-bold text-slate-900">
                    {selectedInvoiceForReceipt.itemName || selectedInvoiceForReceipt.description}
                  </span>
                </div>
                {(selectedInvoiceForReceipt.creditsAdded || selectedInvoiceForReceipt.creditsAmount) ? (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Créditos Adicionados:</span>
                    <span className="font-extrabold text-emerald-600">
                      +{(selectedInvoiceForReceipt.creditsAdded || selectedInvoiceForReceipt.creditsAmount)?.toLocaleString('pt-BR')} créditos
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between">
                  <span className="text-slate-500">Forma de Pagamento:</span>
                  <span className="font-bold text-slate-900">
                    {(selectedInvoiceForReceipt.method === 'pix' || selectedInvoiceForReceipt.paymentMethod === 'pix') ? '⚡ PIX Instantâneo' : '💳 Cartão de Crédito'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Data e Hora:</span>
                  <span className="font-mono text-slate-700">
                    {selectedInvoiceForReceipt.paidAt
                      ? new Date(selectedInvoiceForReceipt.paidAt).toLocaleString('pt-BR')
                      : selectedInvoiceForReceipt.createdAt
                      ? new Date(selectedInvoiceForReceipt.createdAt).toLocaleString('pt-BR')
                      : '-'}
                  </span>
                </div>
              </div>

              {/* Total */}
              <div className="flex items-center justify-between pt-1">
                <span className="text-sm font-black text-slate-900">VALOR TOTAL:</span>
                <span className="text-2xl font-black text-slate-900">
                  R$ {Number(selectedInvoiceForReceipt.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>

              {/* Ações */}
              <div className="pt-3 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 hover:bg-slate-100 text-xs font-bold text-slate-700 transition cursor-pointer flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4 text-slate-500" />
                  <span>Imprimir Comprovante</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoiceForReceipt(null)}
                  className="px-5 py-2.5 rounded-xl bg-[#142B4A] hover:bg-[#1a3760] text-white text-xs font-bold transition cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL INFORMATIVO DE PAGAMENTO DE FATURA VIA MERCADO PAGO */}
      {selectedInvoiceForPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col border border-slate-200 animate-in zoom-in-95 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="px-6 py-5 bg-[#142B4A] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#009ee3] to-cyan-400 flex items-center justify-center text-white font-black shadow-md">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-black text-lg">Pagamento de Fatura</h3>
                  <p className="text-xs text-slate-300">
                    Fatura #{selectedInvoiceForPayment.id.replace(/^pay-tx-/, '').replace(/^SUB-/, '')} • Mercado Pago
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedInvoiceForPayment(null)}
                className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto text-slate-700 text-xs">
              {/* Resumo do Pedido */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-bold text-slate-600">Descrição:</span>
                  <span className="font-black text-slate-900 text-right">{selectedInvoiceForPayment.itemName || selectedInvoiceForPayment.description}</span>
                </div>
                {selectedInvoiceForPayment.dueDate && (
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Data de Vencimento:</span>
                    <span className="font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200">
                      {new Date(selectedInvoiceForPayment.dueDate).toLocaleDateString('pt-BR')}
                    </span>
                  </div>
                )}
                {(selectedInvoiceForPayment.creditsAdded || selectedInvoiceForPayment.creditsAmount) ? (
                  <div className="flex justify-between items-center text-xs">
                    <span className="text-slate-500">Créditos Inclusos:</span>
                    <span className="font-extrabold text-amber-600">
                      +{(selectedInvoiceForPayment.creditsAdded || selectedInvoiceForPayment.creditsAmount)?.toLocaleString('pt-BR')} créditos/mês
                    </span>
                  </div>
                ) : null}
                <div className="flex justify-between items-center text-base pt-2 border-t border-slate-200">
                  <span className="font-black text-slate-800">Total a Pagar:</span>
                  <span className="font-black text-2xl text-emerald-600">
                    R$ {Number(selectedInvoiceForPayment.amount).toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Informativo de Condições de Pagamento */}
              <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 font-extrabold text-blue-950 text-xs">
                  <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" />
                  <span>Pagamento 100% Gerenciado pelo Mercado Pago</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Ao clicar abaixo, você será direcionado à plataforma segura do <strong>Mercado Pago</strong> para escolher sua forma de pagamento:
                </p>
                <ul className="space-y-1.5 text-[11px] text-slate-700">
                  <li className="flex items-center gap-2">
                    <QrCode className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span><strong>PIX:</strong> QR Code gerado no Mercado Pago com liberação imediata.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CreditCard className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span><strong>Cartão de Crédito:</strong> Aprovação na hora com parcelamento.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Receipt className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span><strong>Boleto Bancário:</strong> Compensação em até 1 dia útil.</span>
                  </li>
                </ul>
              </div>

              {/* Botão Principal: Ir ao Mercado Pago */}
              <button
                type="button"
                onClick={() => handlePayInvoiceWithMercadoPago(selectedInvoiceForPayment)}
                disabled={loadingMpRedirect === selectedInvoiceForPayment.id}
                className="w-full py-4 bg-gradient-to-r from-[#009ee3] to-[#007eb5] hover:from-[#008cd0] hover:to-[#006fa1] text-white font-black rounded-2xl text-xs sm:text-sm transition cursor-pointer shadow-lg shadow-blue-500/25 flex items-center justify-center gap-2"
              >
                {loadingMpRedirect === selectedInvoiceForPayment.id ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Abrindo Mercado Pago...</span>
                  </>
                ) : (
                  <>
                    <ExternalLink className="w-4 h-4" />
                    <span>Fazer Pagamento no Mercado Pago ➔</span>
                  </>
                )}
              </button>

              {/* Botão Secundário: Verificar Confirmação */}
              <button
                type="button"
                onClick={async () => {
                  setConfirmingInvoicePayment(true);
                  try {
                    const res = await api.confirmCheckout(selectedInvoiceForPayment.id);
                    if (res && (res.approved || res.success)) {
                      await loadInvoices();
                      onRefreshUser();
                      const paidInvoice: PaymentTransaction = {
                        ...selectedInvoiceForPayment,
                        status: 'approved',
                        paidAt: new Date().toISOString(),
                      };
                      setSelectedInvoiceForPayment(null);
                      setSelectedInvoiceForReceipt(paidInvoice);
                    } else {
                      alert(res?.message || 'Pagamento ainda não foi confirmado pelo Mercado Pago. Conclua o pagamento na página do Mercado Pago e tente novamente em instantes.');
                    }
                  } catch (err: any) {
                    alert(err.message || 'Pagamento ainda não foi confirmado pelo Mercado Pago. Aguarde alguns instantes e tente novamente.');
                  } finally {
                    setConfirmingInvoicePayment(false);
                  }
                }}
                disabled={confirmingInvoicePayment}
                className="w-full py-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 text-slate-800 font-bold rounded-2xl text-xs transition cursor-pointer flex items-center justify-center gap-2"
              >
                {confirmingInvoicePayment ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Consultando Mercado Pago...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Já realizei o pagamento no Mercado Pago — Verificar Liberação</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
