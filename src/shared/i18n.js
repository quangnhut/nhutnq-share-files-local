'use strict';

// UI strings in Vietnamese (default) and English (plan 14). Shared by main (CommonJS) and the
// sandboxed renderer (<script>, sets window.i18n), like validate.js.
//   t(lang, 'server.running', { port: 3000 })   →  "Đang chạy trên cổng 3000"
//   tn(lang, 'stats.devices', 2)                 →  picks 'stats.devices.one' / '.other'
// Both dictionaries must have exactly the same keys (checked by test/shared/i18n.test.js).
(function (exports) {
  const LANGUAGES = ['vi', 'en'];
  const DEFAULT_LANGUAGE = 'vi';

  const vi = {
    'app.tagline': 'Chỉ mạng LAN · Riêng tư 100% · Không cloud',
    'header.settings': 'Cài đặt',
    'header.intro': 'Giới thiệu & hướng dẫn',
    'common.close': 'Đóng',
    'common.save': 'Lưu',
    'common.gotIt': 'Đã hiểu',

    'settings.title': 'Cài đặt',
    'settings.port': 'Cổng',
    'settings.portReset': 'Đặt lại mặc định',
    'settings.portHelp': '1024 – 65535. Nếu cổng đang bận, 19 cổng tiếp theo sẽ được thử.',
    'settings.portError': 'Nhập một số nguyên từ 1024 đến 65535.',
    'settings.portNotice': 'Cổng mới sẽ được dùng ở lần bật máy chủ tiếp theo.',
    'settings.restartNow': 'Khởi động lại ngay',
    'settings.allowUpload': 'Cho phép thiết bị khác tải lên',
    'settings.allowUploadHelp':
      'Thiết bị trong mạng Wi-Fi của bạn có thể thêm tệp (tối đa 5000 MB mỗi tệp) vào thư mục chia sẻ.',
    'settings.statsBar': 'Thanh thống kê',
    'settings.showDevices': 'Thiết bị đang kết nối',
    'settings.showSpeed': 'Tốc độ mạng',
    'settings.showUptime': 'Thời gian máy chủ chạy',
    'settings.saved': 'Đã lưu cài đặt',

    'folders.title': 'Thư mục',
    'folders.add': '+ Thêm thư mục',
    'folders.empty': 'Thêm một thư mục để bắt đầu chia sẻ.',
    'folders.notFound': '⚠ không tìm thấy',
    'folders.rename': 'Đổi tên {name}',
    'folders.renameInput': 'Tên mới cho {name}',
    'folders.remove': 'Ngừng chia sẻ {name}',
    'folders.removeConfirm': 'Ngừng chia sẻ "{name}"?\n\nThư mục và các tệp bên trong không bị xóa.',
    'folders.added.one': 'Đã thêm {n} thư mục',
    'folders.added.other': 'Đã thêm {n} thư mục',
    'folders.skipped': 'bỏ qua {what} — {reason}',
    'folders.items.one': '{n} mục',
    'folders.items.other': '{n} mục',
    'folders.dialogTitle': 'Chọn thư mục để chia sẻ',
    'folders.drop': '📁 Thả thư mục vào đây để chia sẻ',
    'share.err.INVALID': 'Chưa chọn thư mục.',
    'share.err.NAME_EMPTY': 'Tên không được để trống.',
    'share.err.ALREADY_SHARED': 'Đã được chia sẻ.',
    'share.err.NOT_FOUND': 'Không tìm thấy thư mục.',
    'share.err.NOT_A_FOLDER': 'Không phải thư mục.',
    'share.err.UNKNOWN_SHARE': 'Thư mục này không còn được chia sẻ.',

    'server.title': 'Máy chủ',
    'firewall.heading': 'Lưu ý:',
    'firewall.text':
      'lần đầu bật máy chủ, Tường lửa Windows sẽ hỏi quyền truy cập. Chỉ cho phép trên Mạng riêng (Private networks), không bao giờ chọn Mạng công cộng (Public).',
    'server.start': '▶ Bật máy chủ',
    'server.stop': '■ Tắt máy chủ',
    'server.starting': 'Đang khởi động…',
    'server.stopping': 'Đang dừng…',
    'server.stopped': 'Đã dừng',
    'server.running': 'Đang chạy trên cổng {port}',
    'server.fellBack': 'Cổng {requested} đang bận — dùng cổng {port}.',
    'server.noFolders': 'Chưa chia sẻ thư mục nào. Hãy thêm một thư mục để thiết bị khác có nội dung để xem.',
    'server.err.portsInUse': 'Các cổng {from}–{to} đều đang được dùng. Hãy chọn cổng khác trong Cài đặt.',
    'server.err.other': 'Không thể bật máy chủ: {detail}',

    'urls.help': 'Mở địa chỉ này trên điện thoại, máy tính bảng hoặc laptop dùng cùng mạng Wi-Fi:',
    'urls.copy': 'Sao chép',
    'urls.copied': 'Đã chép ✓',
    'urls.open': 'Mở',
    'urls.recommended': 'Khuyên dùng',
    'urls.virtual': 'ảo',
    'urls.noNetwork': 'Không có kết nối mạng — hãy kết nối Wi-Fi để chia sẻ.',
    'urls.thisPcOnly': 'Chỉ trên máy này: {url}',

    'stats.label': 'Thống kê máy chủ',
    'stats.devices.one': '● {n} thiết bị',
    'stats.devices.other': '● {n} thiết bị',
    'stats.devicesTitle': 'Thiết bị đã gửi yêu cầu trong 60 giây qua',
    'stats.speedTitle': '↓ gửi tới thiết bị · ↑ nhận từ thiết bị',
    'stats.uptimeTitle': 'Thời gian máy chủ đã chạy',

    'tray.open': 'Mở {app}',
    'tray.start': 'Bật máy chủ',
    'tray.stop': 'Tắt máy chủ',
    'tray.copyUrl': 'Sao chép địa chỉ',
    'tray.quit': 'Thoát',
    'tray.running.one': 'Đang chạy trên {where} · {n} thiết bị',
    'tray.running.other': 'Đang chạy trên {where} · {n} thiết bị',
    'tray.hint': '{app} vẫn đang chạy trong khay hệ thống. Chọn Thoát ở đó để tắt hẳn.',

    'intro.title': 'Chào mừng đến với {app}',
    'intro.what':
      'Biến máy tính Windows của bạn thành máy chủ chia sẻ tệp siêu nhanh trong mạng Wi-Fi. Điện thoại, máy tính bảng hay laptop chỉ cần mở trình duyệt là xem, tải xuống và tải lên tệp — không cần cài thêm gì. Chỉ hoạt động trong mạng LAN, riêng tư 100%, không dùng cloud.',
    'intro.featuresTitle': 'Tính năng chính',
    'intro.f1': 'Chia sẻ nhiều thư mục cùng lúc, đặt tên tùy ý.',
    'intro.f2': 'Bật / tắt máy chủ chỉ với một nút bấm.',
    'intro.f3': 'Tự động hiện địa chỉ mạng để mở trên thiết bị khác.',
    'intro.f4': 'Kéo thả thư mục vào cửa sổ để chia sẻ.',
    'intro.f5': 'Tải tệp lên máy tính, tối đa 5000 MB mỗi tệp (mặc định tắt).',
    'intro.f6': 'Thống kê trực tiếp: số thiết bị, tốc độ, thời gian chạy.',
    'intro.f7': 'Vẫn chạy trong khay hệ thống khi đóng cửa sổ.',
    'intro.stepsTitle': 'Cách sử dụng',
    'intro.s1': 'Thêm thư mục bằng nút “+ Thêm thư mục” hoặc kéo thả vào cửa sổ.',
    'intro.s2': 'Bấm “Bật máy chủ”.',
    'intro.s3': 'Trên điện thoại, kết nối cùng mạng Wi-Fi rồi mở địa chỉ hiện trong ứng dụng.',
    'intro.s4': 'Xem và tải tệp về. Muốn gửi tệp lên máy tính, hãy bật tải lên trong Cài đặt.',
    'intro.s5': 'Đóng cửa sổ thì máy chủ vẫn chạy trong khay hệ thống. Chọn Thoát ở khay để tắt hẳn.',
    'intro.s6': 'Khi Tường lửa Windows hỏi, chỉ cho phép trên Mạng riêng (Private networks).',
    'intro.author': 'Tác giả: {name}',
    'intro.version': 'Phiên bản {version}',

    'web.sharedFolders': 'Thư mục chia sẻ',
    'web.noShares': 'Chưa có thư mục nào được chia sẻ.',
    'web.notAvailable': 'Không khả dụng',
    'web.home': 'Trang chủ',
    'web.breadcrumb': 'Đường dẫn',
    'web.view': 'Xem',
    'web.pages': 'Trang',
    'web.prev': '← Trước',
    'web.next': 'Sau →',
    'web.pageOf': 'Trang {page}/{pages}',
    'web.folders.one': '{n} thư mục',
    'web.folders.other': '{n} thư mục',
    'web.files.one': '{n} tệp',
    'web.files.other': '{n} tệp',
    'web.chooseFiles': 'Chọn tệp để tải lên',
    'web.upload': 'Tải lên',
    'web.maxPerFile': 'Tối đa {limit} mỗi tệp',
    'web.filter': 'Lọc trang này',
    'web.sort': 'Sắp xếp:',
    'web.sortName': 'Tên',
    'web.sortSize': 'Kích thước',
    'web.sortDate': 'Ngày',
    'web.noMatch': 'Không có kết quả trên trang này.',
    'web.emptyFolder': 'Thư mục này trống.',
    'web.backHome': 'Quay lại danh sách thư mục',
    'web.err.notFound': 'Không tìm thấy',
    'web.err.method': 'Phương thức không được phép',
    'web.err.generic': 'Đã xảy ra lỗi',
    'web.err.uploadFailed': 'Tải lên thất bại',
    'web.err.crossOrigin': 'Tệp phải được tải lên từ chính trang này.',
    'web.err.uploadsOff': 'Tính năng tải lên đang tắt trên máy tính.',

    'up.tooBig': 'Tệp vượt quá giới hạn {limit}',
    'up.noSpace': 'Máy tính không đủ dung lượng trống.',
    'up.notMultipart': 'Cần gửi dữ liệu dạng multipart/form-data.',
    'up.saveFailed': 'Không thể lưu tệp.',
    'up.tooMany': 'Quá nhiều tệp (tối đa {max}).',
    'up.malformed': 'Dữ liệu tải lên bị lỗi.',
    'up.noFile': 'Không nhận được tệp nào.',
    'up.waiting': 'Đang chờ…',
    'up.cancel': 'Hủy',
    'up.cancelName': 'Hủy {name}',
    'up.tooLarge': 'Quá lớn (tối đa {limit})',
    'up.left': 'còn {time}',
    'up.savedAs': 'Đã lưu: {name}',
    'up.failed': 'Tải lên thất bại ({status})',
    'up.lost': 'Mất kết nối',
    'up.cancelled': 'Đã hủy',
    'up.sec': '{s} giây',
    'up.min': '{m} phút {s} giây',
    'up.hour': '{h} giờ {m} phút',
  };

  const en = {
    'app.tagline': 'LAN only · 100% private · no cloud',
    'header.settings': 'Settings',
    'header.intro': 'About & guide',
    'common.close': 'Close',
    'common.save': 'Save',
    'common.gotIt': 'Got it',

    'settings.title': 'Settings',
    'settings.port': 'Port',
    'settings.portReset': 'Reset to default',
    'settings.portHelp': "1024 – 65535. If it's busy, the next 19 ports are tried.",
    'settings.portError': 'Enter a whole number from 1024 to 65535.',
    'settings.portNotice': 'Port change applies next time you start the server.',
    'settings.restartNow': 'Restart now',
    'settings.allowUpload': 'Allow uploads from other devices',
    'settings.allowUploadHelp': 'Devices on your Wi-Fi can add files (max 5000 MB each) to shared folders.',
    'settings.statsBar': 'Stats bar',
    'settings.showDevices': 'Connected devices',
    'settings.showSpeed': 'Network speed',
    'settings.showUptime': 'Server uptime',
    'settings.saved': 'Settings saved',

    'folders.title': 'Folders',
    'folders.add': '+ Add folder',
    'folders.empty': 'Add a folder to start sharing.',
    'folders.notFound': '⚠ not found',
    'folders.rename': 'Rename {name}',
    'folders.renameInput': 'New name for {name}',
    'folders.remove': 'Stop sharing {name}',
    'folders.removeConfirm': 'Stop sharing "{name}"?\n\nThe folder and its files are not deleted.',
    'folders.added.one': 'Added {n} folder',
    'folders.added.other': 'Added {n} folders',
    'folders.skipped': 'skipped {what} — {reason}',
    'folders.items.one': '{n} item',
    'folders.items.other': '{n} items',
    'folders.dialogTitle': 'Choose folders to share',
    'folders.drop': '📁 Drop folders to share',
    'share.err.INVALID': 'No folder given.',
    'share.err.NAME_EMPTY': 'Name cannot be empty.',
    'share.err.ALREADY_SHARED': 'Already shared.',
    'share.err.NOT_FOUND': 'Folder not found.',
    'share.err.NOT_A_FOLDER': 'Not a folder.',
    'share.err.UNKNOWN_SHARE': 'That folder is no longer shared.',

    'server.title': 'Server',
    'firewall.heading': 'Heads-up:',
    'firewall.text':
      'the first time you start the server, Windows Firewall will ask for access. Allow it on Private networks only, never Public.',
    'server.start': '▶ Start Server',
    'server.stop': '■ Stop Server',
    'server.starting': 'Starting…',
    'server.stopping': 'Stopping…',
    'server.stopped': 'Stopped',
    'server.running': 'Running on port {port}',
    'server.fellBack': 'Port {requested} was busy — using {port}.',
    'server.noFolders': 'No folders shared yet. Add one so devices have something to browse.',
    'server.err.portsInUse': 'Ports {from}–{to} are all in use. Choose another port in Settings.',
    'server.err.other': "Couldn't start the server: {detail}",

    'urls.help': 'Open this address on any phone, tablet or laptop on the same Wi-Fi:',
    'urls.copy': 'Copy',
    'urls.copied': 'Copied ✓',
    'urls.open': 'Open',
    'urls.recommended': 'Recommended',
    'urls.virtual': 'virtual',
    'urls.noNetwork': 'No network connection — connect to Wi-Fi to share.',
    'urls.thisPcOnly': 'This PC only: {url}',

    'stats.label': 'Server stats',
    'stats.devices.one': '● {n} device',
    'stats.devices.other': '● {n} devices',
    'stats.devicesTitle': 'Devices that made a request in the last 60 seconds',
    'stats.speedTitle': '↓ sent to devices · ↑ received from devices',
    'stats.uptimeTitle': 'Server uptime',

    'tray.open': 'Open {app}',
    'tray.start': 'Start Server',
    'tray.stop': 'Stop Server',
    'tray.copyUrl': 'Copy URL',
    'tray.quit': 'Quit',
    'tray.running.one': 'Running on {where} · {n} device',
    'tray.running.other': 'Running on {where} · {n} devices',
    'tray.hint': '{app} is still running in the tray. Use Quit there to exit.',

    'intro.title': 'Welcome to {app}',
    'intro.what':
      'Turn your Windows PC into a lightning-fast file server on your Wi-Fi. Phones, tablets and laptops just open a browser to browse, download and upload files — nothing to install. LAN only, 100% private, no cloud.',
    'intro.featuresTitle': 'Main features',
    'intro.f1': 'Share several folders at once, with names you choose.',
    'intro.f2': 'Start / stop the server with one click.',
    'intro.f3': 'Network addresses are shown automatically, ready to open on other devices.',
    'intro.f4': 'Drag & drop folders onto the window to share them.',
    'intro.f5': 'Upload files to the PC, up to 5000 MB each (off by default).',
    'intro.f6': 'Live stats: devices, speed and uptime.',
    'intro.f7': 'Keeps running in the system tray when you close the window.',
    'intro.stepsTitle': 'How to use it',
    'intro.s1': 'Add a folder with “+ Add folder”, or drag & drop it onto the window.',
    'intro.s2': 'Click “Start Server”.',
    'intro.s3': 'On your phone, join the same Wi-Fi and open the address shown in the app.',
    'intro.s4': 'Browse and download. To send files to the PC, turn on uploads in Settings.',
    'intro.s5': 'Closing the window keeps the server running in the tray. Use Quit in the tray to stop it.',
    'intro.s6': 'When Windows Firewall asks, allow Private networks only.',
    'intro.author': 'Author: {name}',
    'intro.version': 'Version {version}',

    'web.sharedFolders': 'Shared folders',
    'web.noShares': 'No folders shared yet.',
    'web.notAvailable': 'Not available',
    'web.home': 'Home',
    'web.breadcrumb': 'Breadcrumb',
    'web.view': 'View',
    'web.pages': 'Pages',
    'web.prev': '← Prev',
    'web.next': 'Next →',
    'web.pageOf': 'Page {page} of {pages}',
    'web.folders.one': '{n} folder',
    'web.folders.other': '{n} folders',
    'web.files.one': '{n} file',
    'web.files.other': '{n} files',
    'web.chooseFiles': 'Choose files to upload',
    'web.upload': 'Upload',
    'web.maxPerFile': 'Max {limit} per file',
    'web.filter': 'Filter this page',
    'web.sort': 'Sort:',
    'web.sortName': 'Name',
    'web.sortSize': 'Size',
    'web.sortDate': 'Date',
    'web.noMatch': 'No matches on this page.',
    'web.emptyFolder': 'This folder is empty.',
    'web.backHome': 'Back to shared folders',
    'web.err.notFound': 'Not found',
    'web.err.method': 'Method not allowed',
    'web.err.generic': 'Something went wrong',
    'web.err.uploadFailed': 'Upload failed',
    'web.err.crossOrigin': 'Uploads must come from this page.',
    'web.err.uploadsOff': 'Uploads are turned off on the PC.',

    'up.tooBig': 'File exceeds {limit} limit',
    'up.noSpace': 'Not enough free space on the PC.',
    'up.notMultipart': 'Expected a multipart/form-data upload.',
    'up.saveFailed': 'Could not save the file.',
    'up.tooMany': 'Too many files (max {max}).',
    'up.malformed': 'Malformed upload.',
    'up.noFile': 'No file received.',
    'up.waiting': 'Waiting…',
    'up.cancel': 'Cancel',
    'up.cancelName': 'Cancel {name}',
    'up.tooLarge': 'Too large (max {limit})',
    'up.left': '{time} left',
    'up.savedAs': 'Saved as {name}',
    'up.failed': 'Upload failed ({status})',
    'up.lost': 'Connection lost',
    'up.cancelled': 'Cancelled',
    'up.sec': '{s} s',
    'up.min': '{m} min {s} s',
    'up.hour': '{h} h {m} min',
  };

  const STRINGS = { vi, en };

  /** Language names, each in its own language (shown on the flag buttons). */
  const LANGUAGE_NAMES = { vi: 'Tiếng Việt', en: 'English' };

  /** @param {unknown} lang @returns {'vi'|'en'} */
  function normalizeLanguage(lang) {
    return LANGUAGES.includes(lang) ? lang : DEFAULT_LANGUAGE;
  }

  /**
   * Translated string with {placeholders} filled. Falls back to Vietnamese, then to the key.
   * @param {unknown} lang
   * @param {string} key
   * @param {Record<string, unknown>} [vars]
   */
  function t(lang, key, vars = {}) {
    const dict = STRINGS[normalizeLanguage(lang)];
    const s = Object.hasOwn(dict, key) ? dict[key] : Object.hasOwn(vi, key) ? vi[key] : key;
    return s.replace(/\{(\w+)\}/g, (m, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : m));
  }

  /** Count form: `${key}.one` when n is 1, else `${key}.other`. `{n}` is filled in. */
  function tn(lang, key, n, vars = {}) {
    return t(lang, `${key}.${n === 1 ? 'one' : 'other'}`, { ...vars, n });
  }

  /**
   * Message for a server status in the 'error' state (plan 14), shared by the window and the tray.
   * @param {unknown} lang
   * @param {{ errorCode?: string|null, errorPorts?: {from: number, to: number}|null, error?: string|null }} status
   */
  function serverError(lang, status) {
    if (status.errorCode === 'PORTS_IN_USE' && status.errorPorts) {
      return t(lang, 'server.err.portsInUse', status.errorPorts);
    }
    return t(lang, 'server.err.other', { detail: status.error || '' });
  }

  exports.LANGUAGES = LANGUAGES;
  exports.DEFAULT_LANGUAGE = DEFAULT_LANGUAGE;
  exports.LANGUAGE_NAMES = LANGUAGE_NAMES;
  exports.STRINGS = STRINGS;
  exports.normalizeLanguage = normalizeLanguage;
  exports.t = t;
  exports.tn = tn;
  exports.serverError = serverError;
})(typeof module === 'object' ? module.exports : (globalThis.i18n = {}));
