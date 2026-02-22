const Applet = imports.ui.applet;
const Soup = imports.gi.Soup;
const St = imports.gi.St;
const Gio = imports.gi.Gio;
const Lang = imports.lang;
const Mainloop = imports.mainloop;

const _httpSession = new Soup.Session();

function MyApplet(metadata, orientation, panel_height, instance_id) {
    this._init(metadata, orientation, panel_height, instance_id);
}

MyApplet.prototype = {
    __proto__: Applet.Applet.prototype,

    _init: function(metadata, orientation, panel_height, instance_id) {
        Applet.Applet.prototype._init.call(this, orientation, panel_height, instance_id);
        
        this.container = new St.BoxLayout({ style_class: "applet-box" });
        let icon_path = metadata.path + "/icons/";

        // Функция-помощник для создания связки Иконка + Текст
        this._create_item = function(file_name) {
            let file = Gio.file_new_for_path(icon_path + file_name);
            let gicon = new Gio.FileIcon({ file: file });
            let icon = new St.Icon({ gicon: gicon, icon_size: 16, style_class: "applet-icon" });
            let label = new St.Label({ text: "...", style_class: "applet-label" });
            
            this.container.add_actor(icon);
            this.container.add_actor(label);
            return label;
        };

        // Создаем все 5 элементов
        this.tempLabel = this._create_item("temp.png");
        this.humLabel = this._create_item("hum.png");
        this.windLabel = this._create_item("wind.png");
        this.pressLabel = this._create_item("press.png");
        this.radLabel = this._create_item("rad.png");

        this.actor.add_actor(this.container);
        this._update_loop();
    },

    _update_loop: function() {
        this._loadData();
        Mainloop.timeout_add_seconds(600, Lang.bind(this, this._update_loop));
    },

   _loadData: function() {
        let request = Soup.Message.new('GET', 'https://altra.lt/');
        _httpSession.send_and_read_async(request, 0, null, Lang.bind(this, function(session, result) {
            try {
                let bytes = session.send_and_read_finish(result);
                let html = bytes.get_data().toString();
                
                // Функция ищет текст, который идет СРАЗУ перед юнитом, игнорируя SVG
                let safeMatch = (unit) => {
                    // Регулярка ищет закрывающий тег </svg>, потом пробелы, 
                    // потом нужные нам символы (цифры или звездочки) и юнит.
                    let regex = new RegExp("<\/svg>\\s*([^<]+)\\s*" + unit, "i");
                    let m = html.match(regex);
                    if (m) {
                        let res = m[1].replace(/&nbsp;/g, '').trim(); // Чистим от лишнего
                        return res;
                    }
                    return "***";
                };

                let t = safeMatch("C");
                let h = safeMatch("%");
                let w = safeMatch("m/s");
                let p = safeMatch("mm Hg");
                let rRaw = safeMatch("mkR/val").replace(',', '.');

                let r = isNaN(parseFloat(rRaw)) ? rRaw : parseFloat(rRaw).toFixed(1);

                this.tempLabel.set_text(" " + t + "°C ");
                this.humLabel.set_text(" " + h + "% ");
                this.windLabel.set_text(" " + w + "m/s ");
                this.pressLabel.set_text(" " + p + "mmHg ");
                this.radLabel.set_text(" " + r + " mkR/h");

            } catch (e) {
                this.tempLabel.set_text(" Ошибка ");
            }
        }));
    }
};

function main(metadata, orientation, panel_height, instance_id) {
    return new MyApplet(metadata, orientation, panel_height, instance_id);
}