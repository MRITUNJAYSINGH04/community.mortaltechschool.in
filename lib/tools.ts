/** The tools our lessons use: what each one is, and its official address. `also` holds other spellings. `exact` is for names that are ordinary words too, so capitals must match. */
export type Tool = { name: string; about: string; href: string; also?: string[]; exact?: boolean };

export const TOOLS: Tool[] = [
  { name: "Kali Linux", about: "A Linux system with hundreds of security tools already installed.", href: "https://www.kali.org/", also: ["Kali"] },
  { name: "VirtualBox", about: "Runs a second computer inside yours, so your lab stays separate. Free.", href: "https://www.virtualbox.org/" },
  { name: "VMware", about: "Another way to run virtual machines, free for personal use.", href: "https://www.vmware.com/products/desktop-hypervisor/workstation-and-fusion" },
  { name: "Metasploitable", about: "A deliberately weak Linux machine to practise on. Never put it on the internet.", href: "https://docs.rapid7.com/metasploit/metasploitable-2/" },
  { name: "DVWA", about: "A deliberately weak website for practising web attacks in your own lab.", href: "https://github.com/digininja/DVWA", also: ["Damn Vulnerable Web Application"] },
  { name: "Nmap", about: "Finds the devices on a network and the services they run.", href: "https://nmap.org/" },
  { name: "Zenmap", about: "Nmap with windows and buttons.", href: "https://nmap.org/zenmap/" },
  { name: "Netdiscover", about: "Lists the devices on your local network.", href: "https://github.com/netdiscover-scanner/netdiscover" },
  { name: "Burp Suite", about: "Shows and changes what your browser sends to a website. The Community edition is free.", href: "https://portswigger.net/burp/communitydownload", also: ["Burp"] },
  { name: "Metasploit", about: "Checks whether a known weakness can really be used.", href: "https://www.metasploit.com/", also: ["msfconsole"] },
  { name: "msfvenom", about: "The part of Metasploit that makes test payloads.", href: "https://docs.metasploit.com/docs/using-metasploit/basics/how-to-use-msfvenom.html" },
  { name: "Maltego", about: "Draws links between people, domains and companies.", href: "https://www.maltego.com/" },
  { name: "Nessus", about: "Scans computers for known weaknesses. Essentials is the free version.", href: "https://www.tenable.com/products/nessus/nessus-essentials" },
  { name: "Nikto", about: "Checks a web server for old software and risky files.", href: "https://github.com/sullo/nikto" },
  { name: "WPScan", about: "Checks WordPress sites for weak plugins, themes and users.", href: "https://wpscan.com/" },
  { name: "BeEF", about: "Shows what an attacker could do through a web browser.", href: "https://beefproject.com/", exact: true },
  { name: "sqlmap", about: "Tests a website for SQL injection.", href: "https://sqlmap.org/" },
  { name: "Enum4linux", about: "Reads shares and users from Windows and Samba machines.", href: "https://github.com/CiscoCXSecurity/enum4linux" },
  { name: "Hyena", about: "Shows users, shares and services on Windows networks. Paid, with a free trial.", href: "https://www.systemtools.com/hyena/", exact: true },
  { name: "Wireshark", about: "Shows every packet moving through your network.", href: "https://www.wireshark.org/" },
  { name: "Aircrack-ng", about: "Tests the strength of Wi-Fi passwords on your own network.", href: "https://www.aircrack-ng.org/" },
  { name: "ProxyChains", about: "Sends another program's traffic through a proxy.", href: "https://github.com/rofl0r/proxychains-ng" },
  { name: "Exploit-DB", about: "A public library of published exploits.", href: "https://www.exploit-db.com/", also: ["searchsploit", "Exploit Database"] },
  { name: "theHarvester", about: "Collects a company's public emails, names and subdomains.", href: "https://github.com/laramies/theHarvester" },
  { name: "Shodan", about: "A search engine for devices connected to the internet.", href: "https://www.shodan.io/" },
  { name: "Recon-ng", about: "Runs many public-information searches from one place.", href: "https://github.com/lanmaster53/recon-ng" },
  { name: "Sublist3r", about: "Finds a website's subdomains.", href: "https://github.com/aboul3la/Sublist3r" },
  { name: "Subfinder", about: "Finds subdomains quickly from public sources.", href: "https://github.com/projectdiscovery/subfinder" },
  { name: "Amass", about: "Maps the domains and addresses a company owns.", href: "https://github.com/owasp-amass/amass", exact: true },
  { name: "Hunter.io", about: "Finds public work email addresses for a domain.", href: "https://hunter.io/" },
  { name: "ExifTool", about: "Reads the hidden details in photos and files.", href: "https://exiftool.org/" },
  { name: "Sherlock", about: "Looks for a username across hundreds of sites.", href: "https://github.com/sherlock-project/sherlock", exact: true },
  { name: "WHOIS", about: "Tells you who registered a domain, and when.", href: "https://lookup.icann.org/" },
  { name: "OSINT Framework", about: "A map of free public-information tools.", href: "https://osintframework.com/" },
  { name: "Steghide", about: "Hides a file inside a picture or sound, and gets it back.", href: "https://steghide.sourceforge.net/" },
  { name: "OWASP LLM Top 10", about: "The ten biggest risks in apps built on AI models.", href: "https://genai.owasp.org/llm-top-10/", also: ["OWASP Top 10 for LLM"] },
  { name: "OWASP Top 10", about: "The ten biggest risks in websites.", href: "https://owasp.org/www-project-top-ten/" },
  { name: "MITRE ATT&CK", about: "A free guide to how real attackers work, step by step.", href: "https://attack.mitre.org/", also: ["ATT&CK"] },
  { name: "CVE", about: "The public list of known weaknesses, each with its own number.", href: "https://www.cve.org/", exact: true },
  { name: "CVSS", about: "The score from 0 to 10 that says how serious a weakness is.", href: "https://www.first.org/cvss/", exact: true },
  { name: "VirusTotal", about: "Checks a file or link with dozens of antivirus engines.", href: "https://www.virustotal.com/" },
  { name: "Tor Browser", about: "A browser that hides where you are.", href: "https://www.torproject.org/", also: ["Tor browser"] },
  { name: "HackerOne", about: "Runs bug bounty programmes that pay for reported weaknesses.", href: "https://www.hackerone.com/" },
  { name: "Bugcrowd", about: "Another home for bug bounty programmes.", href: "https://www.bugcrowd.com/" },
  { name: "Wappalyzer", about: "Tells you what a website is built with.", href: "https://www.wappalyzer.com/" },
  { name: "Ubuntu", about: "A popular free Linux system.", href: "https://ubuntu.com/" },
  { name: "OpenSSL", about: "Makes keys and certificates, and encrypts files.", href: "https://www.openssl.org/" },
  { name: "Python", about: "The programming language most security tools use. Free.", href: "https://www.python.org/" },
  { name: "MobSF", about: "Checks Android and iPhone apps for weaknesses.", href: "https://github.com/MobSF/Mobile-Security-Framework-MobSF" },
  { name: "Frida", about: "Changes how an app behaves while it runs.", href: "https://frida.re/", exact: true },
  { name: "Jadx", about: "Turns an Android app back into readable code.", href: "https://github.com/skylot/jadx" },
  { name: "Apktool", about: "Takes an Android app apart and rebuilds it.", href: "https://apktool.org/" },
  { name: "Drozer", about: "Tests how Android apps talk to each other.", href: "https://github.com/ReversecLabs/drozer" },
  { name: "Dex2Jar", about: "Converts Android code so Java tools can read it.", href: "https://github.com/pxb1988/dex2jar" },
  { name: "ADB", about: "Controls an Android phone from your computer.", href: "https://developer.android.com/tools/adb", exact: true },
  { name: "n8n", about: "Connects apps together to automate work.", href: "https://n8n.io/" },
  { name: "MCP", about: "The open standard that lets AI models use tools.", href: "https://modelcontextprotocol.io/", exact: true },
];

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const FINDERS = TOOLS.map((tool) => ({ tool, find: new RegExp(`(?<![\\w-])(?:${[tool.name, ...(tool.also ?? [])].map(escape).join("|")})(?![\\w-])`, tool.exact ? "" : "i") }));

export const toolNamed = (name: string) => TOOLS.find((t) => t.name === name);

/** The tools a lesson talks about, the ones in its title first, then in the order they come up. At most eight. */
export function toolsIn(title: string, ...rest: string[]): Tool[] {
  const text = [title, ...rest].join("\n");
  return FINDERS.map(({ tool, find }) => ({ tool, at: text.search(find) })).filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at).slice(0, 8).map(({ tool }) => tool);
}
