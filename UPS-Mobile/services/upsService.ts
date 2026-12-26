import { reportFormat } from './aiReport';
import axios from 'axios';
import { useQuery, UseQueryResult } from '@tanstack/react-query';
import { AIProvider, ProviderConfig, sendAIChatCompletion, isLocalProvider } from './aiService';

// Global storage for the discovered port name
// Dynamic Discovery for multi-device support
export let discoveredPortName: string | null = null; 
let sessionCookie: string | null = null;

export interface UPSWorkInfo {
  batteryCapacity: number;
  batteryRemainTime: number;
  inputVoltage: string;
  inputFrequency: string;
  outputVoltage: string;
  outputCurrent: string;
  batteryVoltage: string;
  temperatureView: string;
  workMode: string;
  outputLoadPercent: string;
  buzzerCtrl: boolean;
  ecomode: string;
  autoReboot: string;
  converterMode: string;
  warnings: string[];
  deviceName?: string;
  outputFrequency?: string;
  outputRatingVoltage?: number;
  /** "on-line", "line-interactive", ... */
  morphological?: string;
  /** Phases in and out, such as "1/1". */
  ioPhase?: string;
}

export interface UPSEventLog {
  id: number;
  occurTime: string;
  eventName: string;
  eventLevel: string;
  devName: string;
  sn: string;
}

export interface UPSDataResponse {
  workInfo: UPSWorkInfo;
  version?: string;
  customer?: string;
  protocolType?: string;
  hostName?: string;
  portName?: string;
}

/**
 * ViewPower reports the running state as workMode ("Line mode", "Battery mode", "ECO mode", ...).
 * The UPS is supplying power in every mode except standby, fault and shutdown.
 */
const OPERATIONAL_MODES = ['line', 'online', 'power on', 'battery', 'eco', 'converter', 'bypass'];

export const isUPSOperational = (workMode?: string | null): boolean => {
  const mode = (workMode || '').toLowerCase();
  return OPERATIONAL_MODES.some((m) => mode.includes(m));
};

export const isOnBattery = (workMode?: string | null): boolean => /battery/i.test(workMode || '');
/** The key of the running state under `unit.modes`; undefined for a state that has no translation. */
export const modeKey = (workMode?: string) => {
  const mode = (workMode ?? '').toLowerCase();
  if (!mode) return 'none';
  if (isTestRunning(mode)) return 'test';
  if (mode.includes('battery')) return 'battery';
  if (mode.includes('line') || mode.includes('avr') || mode.includes('power on')) return 'line';
  return ['eco', 'converter', 'bypass', 'standby', 'fault'].find((m) => mode.includes(m));
};
export const isTestRunning = (workMode?: string | null): boolean => /battery test/i.test(workMode || '');
/** ViewPower offers the battery test only in these modes. */
export const canStartTest = (workMode?: string | null): boolean => /^(line|eco|converter)/i.test(workMode || '');

/** Windows blocks the ViewPower port for other devices until this is run on the UPS computer. */
export const FIREWALL_CMD = 'netsh advfirewall firewall add rule name="UPS ViewPower" dir=in action=allow protocol=TCP localport=15178';

const getUrls = (ip: string) => {
  const base = `http://${ip}:15178`;
  return {
    BASE: base,
    MONITOR: `${base}/ViewPower/workstatus/reqMonitorData`,
    LOGS: `${base}/ViewPower/history/qryEventRecords`,
    LOGIN: `${base}/ViewPower/login/userLogin`,
    CONTROL: `${base}/ViewPower/control/realTimeCtrl`,
    REFERER: `${base}/ViewPower/monitor`
  };
};

const getHeaders = (base: string, referer: string, session: string | null) => ({
  'Content-Type': 'application/x-www-form-urlencoded',
  'X-Requested-With': 'XMLHttpRequest',
  'Origin': base,
  'Referer': referer,
  ...(session ? { 'Cookie': `VPCookie=${session}` } : {}),
});

/**
 * Robust HTML Parser for ViewPower Event Records Table
 */
const parseEventLogsHTML = (html: string): UPSEventLog[] => {
  const logs: UPSEventLog[] = [];
  try {
    // Regex to find all table rows (excluding headers)
    // Looking for <tr>...</tr> that contains data
    const rowRegex = /<tr>([\s\S]*?)<\/tr>/g;
    let match;

    while ((match = rowRegex.exec(html)) !== null) {
      const rowContent = match[1];

      // Skip header/footer rows (they don't have style="display: none;")
      if (!rowContent.includes('style="display: none;"')) continue;

      // Extract cells using regex
      // Cells are usually <td ...> ... </td>
      const cellRegex = /<td[\s\S]*?>([\s\S]*?)<\/td>/g;
      const cells: string[] = [];
      let cellMatch;
      while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
        // Clean up whitespace, newlines and tabs
        cells.push(cellMatch[1].replace(/[\n\r\t]/g, '').trim());
      }

      if (cells.length >= 6) {
        // cells[0]: Hidden ID (e.g. "20")
        // cells[1]: Visible ID (e.g. "1")
        // cells[2]: Image Level (e.g. "<img src=\"/ViewPower/images/level3.png\">")
        // cells[3]: Date (e.g. "2026-04-01 21:44:20")
        // cells[4]: Event (e.g. "AC recovery")
        // cells[5]: Type (e.g. "Input event")

        const levelMatch = cells[2].match(/level(\d+)\.png/);
        const level = levelMatch ? levelMatch[1] : "3"; // Default to INFO

        logs.push({
          id: parseInt(cells[0]) || Math.random(),
          occurTime: cells[3],
          eventName: cells[4],
          eventLevel: level === "1" ? "ERROR" : level === "2" ? "WARN" : "INFO",
          devName: cells[5],
          sn: ""
        });
      }
    }
  } catch (e) {
    console.error('HTML Parsing Failed:', e);
  }
  return logs;
};

export const fetchUPSData = async (ip: string): Promise<UPSDataResponse> => {
  const urls = getUrls(ip);
  const cacheBuster = Math.random();

  try {
    const response = await axios.post(`${urls.MONITOR}?${cacheBuster}`,
      `portName=${discoveredPortName || ''}`,
      {
        headers: getHeaders(urls.BASE, urls.REFERER, sessionCookie),
        timeout: 8000,
        withCredentials: true,
      }
    );

    const setCookie = response.headers['set-cookie'];
    if (setCookie && setCookie[0]) {
      const match = setCookie[0].match(/VPCookie=([^;]+)/);
      if (match) {
        sessionCookie = match[1];
      }
    }

    // SAFE GLOBAL DISCOVERY: Find the real port identity for this user
    const html = response.data;
    if (typeof html === 'string') {
      const portMatch = html.match(/name="portName"\s+value=["'](USB[^"']+)["']/i) ||
                       html.match(/name="comPort"\s+value=["'](USB[^"']+)["']/i);

      if (portMatch && portMatch[1]) {
        discoveredPortName = portMatch[1];
      }
    }

    if (html && typeof html === 'object' && html.portName) {
      discoveredPortName = html.portName;
    }

    return response.data;
  } catch (error: any) {
    console.warn(`[UPS Connection] Failed to reach http://${ip}:15178 - ${error.message}`);
    throw error;
  }
};

export interface ConnectionTestResult {
  success: boolean;
  message: string;
  portName?: string;
}

export const testUPSConnection = async (ip: string): Promise<ConnectionTestResult> => {
  if (!ip || !ip.trim()) {
    return { success: false, message: 'IP adresi belirtilmedi' };
  }
  const cleanIp = ip.trim();
  const urls = getUrls(cleanIp);
  try {
    const response = await axios.post(
      `${urls.MONITOR}?${Math.random()}`,
      `portName=${discoveredPortName || ''}`,
      {
        headers: getHeaders(urls.BASE, urls.REFERER, sessionCookie),
        timeout: 4000,
        withCredentials: true,
      }
    );

    const html = response.data;
    let portName: string | undefined;
    if (typeof html === 'string') {
      const portMatch = html.match(/name="portName"\s+value=["'](USB[^"']+)["']/i) ||
                       html.match(/name="comPort"\s+value=["'](USB[^"']+)["']/i);
      if (portMatch && portMatch[1]) {
        portName = portMatch[1];
        discoveredPortName = portName;
      }
    }

    if (html?.portName) portName = html.portName;

    return {
      success: true,
      message: 'OK',
      portName: portName || discoveredPortName || undefined,
    };
  } catch (error: any) {
    return {
      success: false,
      message: error?.message || 'Network Error',
    };
  }
};

export const fetchUPSLogs = async (ip: string): Promise<UPSEventLog[]> => {
  // CRITICAL: Ensure discovery is triggered before logs
  if (!discoveredPortName) {
    try {
      await fetchUPSData(ip);
    } catch (e) {}
  }

  const urls = getUrls(ip);
  const now = new Date();
  // ViewPower filters by its local date, not by UTC
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const today = day(now);
  const lastSevenDays = day(new Date(now.getTime() - 7 * 86400000));

  const params = new URLSearchParams({
    comPort: discoveredPortName || 'USB4A0DAEE', // Fallback to your ID to fix immediate view
    prodid: 'P01',
    sn: '',
    startDate: lastSevenDays,
    endDate: today
  });

  try {
    const response = await axios.post(urls.LOGS, params.toString(), {
      headers: getHeaders(urls.BASE, urls.REFERER, sessionCookie),
      timeout: 10000,
    });

    if (typeof response.data === 'string') {
      if (response.data.includes('nologin')) {
        throw new Error('nologin');
      }
      // If it's a string, it's likely the HTML table we saw
      return parseEventLogsHTML(response.data);
    }

    return Array.isArray(response.data) ? response.data : [];
  } catch (error: any) {
    // An empty list would read as "no outages", so the failure has to reach the screen
    console.warn('Logs Fetch Error:', error.message);
    throw error;
  }
};

export type UPSCommand = 'buzzerON' | 'buzzerOFF' | 'secondsTestStart' | 'secondsTestCancel';
export type UPSCommandResult = 'success' | 'nologin' | 'failed';

/** Sends one of ViewPower's own real-time commands. ViewPower answers "success", "nologin" or an error text. */
export const sendUPSCommand = async (ip: string, type: UPSCommand): Promise<UPSCommandResult> => {
  const urls = getUrls(ip);
  if (!discoveredPortName) await fetchUPSData(ip);
  const response = await axios.post(
    `${urls.CONTROL}?${Math.random()}`,
    new URLSearchParams({ portName: discoveredPortName || '', type, minute: '0.2' }).toString(),
    { headers: getHeaders(urls.BASE, urls.REFERER, sessionCookie), timeout: 15000, withCredentials: true, responseType: 'text' }
  );
  const answer = String(response.data).trim();
  return answer === 'success' || answer === 'nologin' ? answer : 'failed';
};

export type UPSLoginResult = 'success' | 'wrong' | 'forbidden' | 'blocked';

/** Opens a ViewPower session. The password is only sent, never stored. */
export const loginToUPS = async (ip: string, password: string): Promise<UPSLoginResult> => {
  const urls = getUrls(ip);
  const response = await axios.post(
    `${urls.LOGIN}?${Math.random()}`,
    new URLSearchParams({ password, loginType: 'local' }).toString(),
    { headers: getHeaders(urls.BASE, urls.REFERER, sessionCookie), timeout: 8000, withCredentials: true, responseType: 'text' }
  );
  const answer = String(response.data).trim();
  if (answer === 'failure') return 'wrong';
  if (answer === 'forbid') return 'forbidden';
  if (answer.startsWith('IP blocked')) return 'blocked';
  const match = response.headers['set-cookie']?.[0]?.match(/VPCookie=([^;]+)/);
  if (match) sessionCookie = match[1];
  return 'success';
};

/** Without data, every new try starts as "loading" again. After a first failure it has to stay a failure until it works. */
const keepFailure = <T,>({ data, isLoading, isError, isFetching, refetch, errorUpdateCount }: UseQueryResult<T>) => {
  const failed = isError || (data === undefined && errorUpdateCount > 0);
  return { data, isLoading: isLoading && !failed, isError: failed, isFetching, refetch };
};

export const useUPSData = (ip: string) => {
  return keepFailure(useQuery({
    queryKey: ['upsData', ip],
    queryFn: () => fetchUPSData(ip),
    refetchInterval: (query: any) => {
      // Hata durumunda sonsuz log ve ag dongusune girmemesi icin durdurulur
      if (query.state.status === 'error') {
        return false;
      }
      return 3000;
    },
    retry: 1,
    retryDelay: 1500,
    enabled: !!ip,
  }));
};

export const useUPSLogs = (ip: string, enabled = true) => {
  return keepFailure(useQuery({
    queryKey: ['upsLogs', ip],
    queryFn: () => fetchUPSLogs(ip),
    refetchInterval: (query: any) => {
      if (query.state.status === 'error') {
        return false;
      }
      return 15000;
    },
    retry: 1,
    enabled: enabled && !!ip,
  }));
};

export const analyzeUPSWithAI = async (
  provider: AIProvider,
  config: ProviderConfig,
  data: UPSWorkInfo
): Promise<string> => {
  const i18n = require('./i18n').default;
  const isTr = i18n.language?.startsWith('tr');

  return sendAIChatCompletion(
    provider,
    config,
    [
      {
        role: 'system',
        content: isTr
          ? `Sen bir endüstriyel UPS uzmanı ve veri analistisin. Sana gelen donanım verilerini inceleyerek sistemin sağlığını, verimliliğini ve olası riskleri analiz etmelisin. 
             Yanıtın sade ve doğrudan olmalı. Asla LaTeX ($...$, \\approx, \\times, \\frac vb.) kullanma; bunun yerine ≈, ×, °C, ± gibi düz Unicode semboller kullan.
${reportFormat(true)}`
          : `You are an industrial UPS expert and data analyst. Analyze the provided hardware data to evaluate system health, efficiency, and potential risks. 
             Your response must be plain and direct. Never use LaTeX syntax ($...$, \\approx, \\times, \\frac, etc.); use plain Unicode symbols like ≈, ×, °C, ± instead.
${reportFormat(false)}`,
      },
      {
        role: 'user',
        content: isTr
          ? `Donanım Verileri: Batarya %${data.batteryCapacity}, Voltaj ${data.batteryVoltage}V, Kalan Süre ${data.batteryRemainTime} dk, Giriş ${data.inputVoltage}V, Çıkış ${data.outputVoltage}V, Yük %${Number(data.outputLoadPercent)}, Sıcaklık ${data.temperatureView}°C, Mod ${data.workMode}. Uyarılar: ${data.warnings.join(', ') || 'Yok'}. 
             Bu verileri analiz et ve sistem durumunu raporla.`
          : `Hardware Data: Battery ${data.batteryCapacity}%, Voltage ${data.batteryVoltage}V, Remaining Time ${data.batteryRemainTime} mins, Input ${data.inputVoltage}V, Output ${data.outputVoltage}V, Load ${Number(data.outputLoadPercent)}%, Temp ${data.temperatureView}°C, Mode ${data.workMode}. Warnings: ${data.warnings.join(', ') || 'None'}. 
             Analyze this data and report the system status.`,
      },
    ],
    // Local models (Ollama, LM Studio) often need well over a minute on consumer hardware, more while they load
    { temperature: 0.5, maxTokens: 1024, timeout: isLocalProvider(provider) ? 180000 : 15000 }
  );
};
