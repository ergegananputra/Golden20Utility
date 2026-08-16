export namespace main {
	
	export class Settings {
	    position: string;
	    soundEnabled: boolean;
	    focusDuration: number;
	    restDuration: number;
	    testMode: boolean;
	    opacity: number;
	
	    static createFrom(source: any = {}) {
	        return new Settings(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.position = source["position"];
	        this.soundEnabled = source["soundEnabled"];
	        this.focusDuration = source["focusDuration"];
	        this.restDuration = source["restDuration"];
	        this.testMode = source["testMode"];
	        this.opacity = source["opacity"];
	    }
	}

}

