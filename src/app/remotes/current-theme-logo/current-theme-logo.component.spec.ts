import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateService } from '@ngx-translate/core'
import { of, ReplaySubject } from 'rxjs'

import { ThemeService } from '@onecx/angular-integration-interface'
import { SlotService } from '@onecx/angular-remote-components'
import { provideTranslateTestingService } from '@onecx/angular-testing'
import { REMOTE_COMPONENT_CONFIG, RemoteComponentConfig } from '@onecx/angular-utils'

import { Theme } from 'src/app/shared/generated'
import { OneCXCurrentThemeLogoComponent } from './current-theme-logo.component'

const theme1: Theme = {
  id: 't1',
  name: 'theme1',
  displayName: 'Theme 1'
}

describe('OneCXCurrentThemeLogoComponent', () => {
  let component: OneCXCurrentThemeLogoComponent
  let fixture: ComponentFixture<OneCXCurrentThemeLogoComponent>
  let baseUrlSubject: ReplaySubject<any>

  class MockThemeService {
    currentTheme$ = { asObservable: () => of(theme1) }
  }
  let mockThemeService: MockThemeService
  const slotServiceSpy = {
    init: jasmine.createSpy('init'),
    isSomeComponentDefinedForSlot: jasmine.createSpy('isSomeComponentDefinedForSlot').and.returnValue(of(false))
  }

  function initializeComponent() {
    fixture = TestBed.createComponent(OneCXCurrentThemeLogoComponent)
    component = fixture.componentInstance
    fixture.detectChanges()
  }

  beforeEach(() => {
    mockThemeService = new MockThemeService()
    baseUrlSubject = new ReplaySubject<any>(1)
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }),
        { provide: REMOTE_COMPONENT_CONFIG, useValue: baseUrlSubject },
        { provide: SlotService, useValue: slotServiceSpy },
        { provide: ThemeService, useValue: mockThemeService }
      ]
    }).compileComponents()

    const translate = TestBed.inject(TranslateService)
    translate.setFallbackLang('en')
    slotServiceSpy.isSomeComponentDefinedForSlot.calls.reset()
  })

  describe('initialization', () => {
    it('should create', () => {
      initializeComponent()
      expect(component).toBeTruthy()
    })

    it('should call ocxInitRemoteComponent with the correct config', () => {
      initializeComponent()
      const mockConfig: RemoteComponentConfig = {
        appId: 'appId',
        productName: 'prodName',
        permissions: ['permission'],
        baseUrl: 'base'
      }
      spyOn(component, 'ocxInitRemoteComponent')

      component.ocxRemoteComponentConfig = mockConfig

      expect(component.ocxInitRemoteComponent).toHaveBeenCalledWith(mockConfig)
    })

    it('should initialize remote component', (done: DoneFn) => {
      const config = { baseUrl: 'base_url' } as RemoteComponentConfig
      initializeComponent()

      component.ocxInitRemoteComponent(config)

      baseUrlSubject.asObservable().subscribe((item) => {
        expect(item).toEqual(config)
        done()
      })
    })

    it('should log app config init errors', () => {
      const config = { baseUrl: 'base_url' } as RemoteComponentConfig
      const error = new Error('app config failed')

      initializeComponent()

      const appConfigInitSpy = spyOn(component['appConfigService'], 'init').and.callFake(() => {
        return {
          catch: (callback: (err: Error) => void) => {
            callback(error)
            return Promise.resolve()
          }
        } as any
      })
      spyOn(console, 'error')

      component.ocxInitRemoteComponent(config)

      expect(appConfigInitSpy).toHaveBeenCalledWith('base_url')
      expect(console.error).toHaveBeenCalledWith(error)
    })
  })

  describe('provide logo', () => {
    it('should load - initially', (done) => {
      initializeComponent()
      fixture.componentRef.setInput('logEnabled', true)
      fixture.componentRef.setInput('logPrefix', 'get image url')
      component.themeName = theme1.name

      component.onImageLoad()

      component.imageUrl$?.subscribe({
        next: (data) => {
          if (data) {
            expect(data).toBe('http://onecx-theme-bff:8080/images/' + theme1.name + '/logo')
          }
          done()
        },
        error: done.fail
      })
    })

    describe('provide logo - on error', () => {
      it('should load - failed - used: url', (done) => {
        initializeComponent()
        fixture.componentRef.setInput('logEnabled', true)
        component.themeName = theme1.name
        fixture.componentRef.setInput('imageUrl', 'http://image/url')
        spyOn(component, 'getImageUrl').and.callThrough()

        component.onImageLoadError(component.imageUrl()) // on error using url use the image as next

        component.imageUrl$?.subscribe({
          next: (data) => {
            if (data) {
              expect(data).toBe('http://onecx-theme-bff:8080/images/' + theme1.name + '/logo')
              expect(component.getImageUrl).toHaveBeenCalledOnceWith(theme1.name, 'image')
            }
            done()
          },
          error: done.fail
        })
      })

      it('should use image - failed - use default', (done) => {
        initializeComponent()
        fixture.componentRef.setInput('logEnabled', false)
        fixture.componentRef.setInput('logPrefix', 'default logo')
        component.themeName = theme1.name
        fixture.componentRef.setInput('imageUrl', '/image-url')
        spyOn(component, 'getImageUrl').and.callThrough()

        component.onImageLoadError('http://onecx-theme-bff:8080/images/' + theme1.name + '/logo')

        component.imageUrl$?.subscribe({
          next: (data) => {
            if (data) {
              expect(data).toBe('http://onecx-theme-bff:8080/images/' + theme1.name + '/logo')
              expect(component.getImageUrl).toHaveBeenCalledOnceWith(theme1.name, 'default')
            }
            done()
          },
          error: done.fail
        })
      })
    })

    describe('provide logo - get url', () => {
      it('should get image url - use input image url', () => {
        initializeComponent()
        fixture.componentRef.setInput('logEnabled', false)
        fixture.componentRef.setInput('logPrefix', 'url')
        component.themeName = theme1.name
        fixture.componentRef.setInput('imageUrl', '/url')

        const url = component.getImageUrl(theme1.name, 'url')

        expect(url).toBe(component.imageUrl())
      })

      it('should get url - use default image url', () => {
        initializeComponent()
        fixture.componentRef.setInput('logEnabled', false)
        fixture.componentRef.setInput('logPrefix', 'default url')
        component.themeName = theme1.name
        component.defaultImageUrl = '/default/url'
        fixture.componentRef.setInput('useDefaultLogo', true)

        const url = component.getImageUrl(theme1.name, 'default')

        expect(url).toBe(component.defaultImageUrl)
      })

      it('should get url - unknown prio type', () => {
        initializeComponent()
        fixture.componentRef.setInput('logEnabled', false)
        fixture.componentRef.setInput('logPrefix', 'default url')
        component.themeName = theme1.name
        component.defaultImageUrl = '/default/url'
        fixture.componentRef.setInput('useDefaultLogo', false)

        const url = component.getImageUrl(theme1.name, 'unknown')

        expect(url).toBeUndefined()
      })
    })
  })
})
