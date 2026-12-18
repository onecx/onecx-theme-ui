import { HttpResponse, provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { SimpleChange } from '@angular/core'
import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateService } from '@ngx-translate/core'
import { of, throwError } from 'rxjs'

import { PortalMessageService } from '@onecx/angular-integration-interface'
import { provideTranslateTestingService } from '@onecx/angular-testing'

import { MimeType, ImagesInternalAPIService, Theme } from 'src/app/shared/generated'
import { Utils, LogoRefType } from 'src/app/shared/utils'
import { ThemePropsComponent } from './theme-props.component'

const validTheme = {
  id: 'id',
  name: 'themeName',
  displayName: 'themeDisplayName',
  mandatory: false,
  description: 'description',
  logoUrl: 'https://host/path-to-logo',
  smallLogoUrl: 'https://host/path-to-small_logo',
  faviconUrl: 'https://host/path-to-favicon',
  properties: {
    font: { 'font-family': 'myFont' },
    general: { 'primary-color': 'rgb(0,0,0)' }
  }
}

describe('ThemePropsComponent', () => {
  let component: ThemePropsComponent
  let fixture: ComponentFixture<ThemePropsComponent>
  const msgServiceSpy = jasmine.createSpyObj<PortalMessageService>('PortalMessageService', ['success', 'error'])

  const imgServiceSpy = {
    getImage: jasmine.createSpy('getImage').and.returnValue(of({})),
    deleteImage: jasmine.createSpy('deleteImage').and.returnValue(of({})),
    uploadImage: jasmine.createSpy('uploadImage').and.returnValue(of({})),
    configuration: { basePath: 'basePath' }
  }
  function initTestComponent(): void {
    fixture = TestBed.createComponent(ThemePropsComponent)
    component = fixture.componentInstance
    fixture.componentRef.setInput('changeMode', 'VIEW')
    fixture.componentRef.setInput('theme', undefined)
    fixture.detectChanges()
  }

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ThemePropsComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideTranslateTestingService({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        })
      ]
    })
      .overrideComponent(ThemePropsComponent, {
        add: {
          providers: [
            { provide: ImagesInternalAPIService, useValue: imgServiceSpy },
            { provide: PortalMessageService, useValue: msgServiceSpy }
          ]
        }
      })
      .compileComponents()

    const translate = TestBed.inject(TranslateService)
    translate.setFallbackLang('en')
  }))

  beforeEach(() => {
    msgServiceSpy.success.calls.reset()
    msgServiceSpy.error.calls.reset()
    // to spy data: refill with neutral data and reset call history
    imgServiceSpy.deleteImage.calls.reset()
    imgServiceSpy.getImage.calls.reset()
    imgServiceSpy.uploadImage.calls.reset()
    imgServiceSpy.deleteImage.and.returnValue(of({}))
    imgServiceSpy.getImage.and.returnValue(of({}))
    imgServiceSpy.uploadImage.and.returnValue(of({}))
  })

  it('should create', () => {
    initTestComponent()
    expect(component).toBeTruthy()
  })

  describe('signals', () => {
    it('isThemeFormValid should be false when no theme is set (forms disabled)', () => {
      initTestComponent()
      expect(component.isThemeFormValid() as unknown as boolean).toBeFalse()
    })

    it('isThemeFormValid should be true when theme is valid in EDIT mode', () => {
      initTestComponent()
      fixture.componentRef.setInput('changeMode', 'EDIT')
      component.theme.set(validTheme)
      component.ngOnChanges({ theme: new SimpleChange(undefined, validTheme, true) })
      expect(component.isThemeFormValid() as unknown as boolean).toBeTrue()
    })
  })

  describe('OnChanges', () => {
    beforeEach(() => {
      initTestComponent()
    })

    it('call without theme', () => {
      fixture.componentRef.setInput('changeMode', 'VIEW')
      fixture.componentRef.setInput('theme', undefined)
      component.ngOnChanges({ theme: new SimpleChange(undefined, undefined, true) })

      expect(component.basicForm.disabled).toBeTrue()
    })
  })

  describe('image', () => {
    describe('setBffImageUrl', () => {
      let bffUrl: string | undefined = '/base-path-to-logo'

      beforeEach(() => {
        initTestComponent()
        bffUrl = Utils.bffImageUrl(component.imageBasePath, validTheme.name, LogoRefType.Logo)
      })

      it('call with undefined theme', () => {
        expect(component.setBffImageUrl(undefined, LogoRefType.Logo)).toBeUndefined()
      })

      it('call without external URLs', () => {
        const theme: Theme = { ...validTheme, logoUrl: undefined, smallLogoUrl: undefined, faviconUrl: undefined }
        fixture.componentRef.setInput('changeMode', 'EDIT')
        component.theme.set(theme)
        component.ngOnChanges({ theme: new SimpleChange(undefined, theme, true) })

        expect(component.changeMode()).toBe('EDIT')
        expect(component.bffUrl[LogoRefType.Logo]).toBe(bffUrl)
      })
    })

    describe('on image loading', () => {
      const extUrl = 'https:///path-to-logo'
      const bffUrl = '/base-path-to-logo'
      beforeEach(() => {
        initTestComponent()
        component.bffUrl[LogoRefType.Logo] = bffUrl
      })

      it('should emit header image with ext URL on successful load', () => {
        const emitSpy = spyOn(component.headerImageUrl, 'emit')

        component.onImageLoadResult(true, LogoRefType.Logo, extUrl)

        expect(emitSpy).toHaveBeenCalledWith(extUrl)
      })

      it('should emit header image with bff URL when extUrl is empty', () => {
        const emitSpy = spyOn(component.headerImageUrl, 'emit')

        component.onImageLoadResult(true, LogoRefType.Logo, '')

        expect(emitSpy).toHaveBeenCalledWith(bffUrl)
      })

      it('should emit undefined and reset bff URL on failed load without ext URL', () => {
        const emitSpy = spyOn(component.headerImageUrl, 'emit')

        component.onImageLoadResult(false, LogoRefType.Logo)

        expect(emitSpy).toHaveBeenCalledWith(undefined)
        expect(component.bffUrl[LogoRefType.Logo]).toBeUndefined()
      })

      it('should emit undefined on failed load with ext URL but keep bff URL', () => {
        const emitSpy = spyOn(component.headerImageUrl, 'emit')

        component.onImageLoadResult(false, LogoRefType.Logo, extUrl)

        expect(emitSpy).toHaveBeenCalledWith(undefined)
        expect(component.bffUrl[LogoRefType.Logo]).toBe(bffUrl)
      })
    })

    describe('remove image or URL', () => {
      // create a component and initialize with a theme
      beforeEach(() => {
        initTestComponent()
        fixture.componentRef.setInput('changeMode', 'EDIT')
        component.theme.set(validTheme)
        component.ngOnChanges({ theme: new SimpleChange(undefined, validTheme, true) })
      })

      it('should remove the real logo URL - successful', () => {
        // check current state
        expect(component.basicForm.get('logoUrl')?.value).toBe(validTheme.logoUrl)
        expect(component.basicForm.get('smallLogoUrl')?.value).toBe(validTheme.smallLogoUrl)
        expect(component.basicForm.get('faviconUrl')?.value).toBe(validTheme.faviconUrl)

        // clear external URLs
        component.onRemoveImageUrl(LogoRefType.Logo)
        expect(component.basicForm.get('logoUrl')?.value).toBeNull()
        component.onRemoveImageUrl(LogoRefType.LogoSmall)
        expect(component.basicForm.get('smallLogoUrl')?.value).toBeNull()
        component.onRemoveImageUrl(LogoRefType.Favicon)
        expect(component.basicForm.get('faviconUrl')?.value).toBeNull()
      })

      it('should delete image - successful', () => {
        imgServiceSpy.deleteImage.and.returnValue(of({}))
        const emitSpy = spyOn(component.headerImageUrl, 'emit')
        component.bffUrl[LogoRefType.Logo] = 'some-logo-url'
        component.bffUrl[LogoRefType.LogoSmall] = 'some-small-logo-url'
        component.bffUrl[LogoRefType.Favicon] = 'some-favicon-url'

        component.onRemoveImage(LogoRefType.Logo)
        expect(component.bffUrl[LogoRefType.Logo]).toBeUndefined()
        expect(emitSpy).toHaveBeenCalledWith(undefined)

        component.onRemoveImage(LogoRefType.LogoSmall)
        expect(component.bffUrl[LogoRefType.LogoSmall]).toBeUndefined()

        component.onRemoveImage(LogoRefType.Favicon)
        expect(component.bffUrl[LogoRefType.Favicon]).toBeUndefined()

        // success message for every deleted image
        expect(msgServiceSpy.success.calls.count()).toBe(3)
        expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'IMAGE.DELETE.OK' })
        expect(msgServiceSpy.error).not.toHaveBeenCalled()
        // only the standard logo triggers a header image reset
        expect(emitSpy.calls.count()).toBe(1)
        expect(emitSpy.calls.mostRecent().args).toEqual([undefined])
      })

      it('should not change state on delete image error', () => {
        const errorResponse = { error: 'Cannot remove', statusText: 'Bad Request', status: 400 }
        imgServiceSpy.deleteImage.and.returnValue(throwError(() => errorResponse))
        spyOn(console, 'error')
        component.bffUrl[LogoRefType.Logo] = 'some-logo-url'

        component.onRemoveImage(LogoRefType.Logo)

        expect(imgServiceSpy.deleteImage).toHaveBeenCalledWith({ refId: validTheme.name, refType: LogoRefType.Logo })
        expect(component.bffUrl[LogoRefType.Logo]).toBe('some-logo-url')
        expect(console.error).toHaveBeenCalledWith('deleteImage', errorResponse)
        expect(msgServiceSpy.error).toHaveBeenCalledWith({ summaryKey: 'IMAGE.DELETE.NOK' })
        expect(msgServiceSpy.success).not.toHaveBeenCalled()
      })

      it('should show a success message when a non-logo image is deleted', () => {
        imgServiceSpy.deleteImage.and.returnValue(of({}))
        component.bffUrl[LogoRefType.Favicon] = 'some-favicon-url'

        component.onRemoveImage(LogoRefType.Favicon)

        expect(imgServiceSpy.deleteImage).toHaveBeenCalledWith({ refId: validTheme.name, refType: LogoRefType.Favicon })
        expect(component.bffUrl[LogoRefType.Favicon]).toBeUndefined()
        expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'IMAGE.DELETE.OK' })
        expect(msgServiceSpy.error).not.toHaveBeenCalled()
      })

      it('should not call the api nor any message when no image is loaded', () => {
        // theme is set (from beforeEach), but no image is loaded for this type
        component.bffUrl[LogoRefType.Logo] = undefined

        component.onRemoveImage(LogoRefType.Logo)

        expect(imgServiceSpy.deleteImage).not.toHaveBeenCalled()
        expect(msgServiceSpy.success).not.toHaveBeenCalled()
        expect(msgServiceSpy.error).not.toHaveBeenCalled()
      })

      it('should not call the api nor any message when the theme has no name', () => {
        const themeWithoutName = { ...validTheme, name: undefined }
        component.theme.set(themeWithoutName)
        component.ngOnChanges({ theme: new SimpleChange(validTheme, themeWithoutName, true) })
        component.bffUrl[LogoRefType.Logo] = 'some-logo-url'

        component.onRemoveImage(LogoRefType.Logo)

        expect(imgServiceSpy.deleteImage).not.toHaveBeenCalled()
        expect(msgServiceSpy.success).not.toHaveBeenCalled()
        expect(msgServiceSpy.error).not.toHaveBeenCalled()
      })
    })

    describe('file upload', () => {
      beforeEach(() => {
        initTestComponent()
        fixture.componentRef.setInput('changeMode', 'VIEW')
        fixture.componentRef.setInput('theme', { ...validTheme })
        component.ngOnChanges({ theme: new SimpleChange(undefined, validTheme, true) })
      })

      describe('checks before', () => {
        it('should not upload a file if theme is not set', () => {
          fixture.componentRef.setInput('theme', undefined)
          const blob = new Blob(['a'.repeat(10)], { type: MimeType.Png })
          const file = new File([blob], 'test.png', { type: MimeType.Png })
          const event = { target: { files: [file] } }

          component.onFileUpload(event as any, LogoRefType.Logo)

          expect(imgServiceSpy.uploadImage).not.toHaveBeenCalled()
        })

        it('should not upload a file that is too large', () => {
          const largeBlob = new Blob(['a'.repeat(120000)], { type: MimeType.Png })
          const largeFile = new File([largeBlob], 'test.png', { type: MimeType.Png })
          const event = { target: { files: [largeFile] } }

          component.onFileUpload(event as any, LogoRefType.Logo)

          expect(msgServiceSpy.error).toHaveBeenCalledWith({
            summaryKey: 'IMAGE.CONSTRAINT.FAILED',
            detailKey: 'IMAGE.CONSTRAINT.SIZE'
          })
        })

        it('should not upload a file without correct extension', () => {
          imgServiceSpy.getImage.and.returnValue(throwError(() => new Error()))
          const blob = new Blob(['a'.repeat(10)], { type: MimeType.Png })
          const file = new File([blob], 'test.wrong', { type: MimeType.Png })
          const event = { target: { files: [file] } }

          component.onFileUpload(event as any, LogoRefType.Logo)

          expect(msgServiceSpy.error).toHaveBeenCalledWith({
            summaryKey: 'IMAGE.CONSTRAINT.FAILED',
            detailKey: 'IMAGE.CONSTRAINT.FILE_TYPE'
          })
        })

        it('should display error if there are no files on upload image', () => {
          const event = { target: { files: undefined } }
          component.basicForm.controls['name'].setValue('name')

          component.onFileUpload(event as any, LogoRefType.Logo)

          expect(msgServiceSpy.error).toHaveBeenCalledWith({
            summaryKey: 'IMAGE.CONSTRAINT.FAILED',
            detailKey: 'IMAGE.CONSTRAINT.FILE_MISSING'
          })
        })
      })

      describe('upload', () => {
        it('should upload logo - png success', () => {
          const fileType = MimeType.Png
          const mockHttpResponse: HttpResponse<Blob> = new HttpResponse({
            body: new Blob([''], { type: fileType }),
            status: 200
          })
          imgServiceSpy.getImage.and.returnValue(of(mockHttpResponse))
          const blob = new Blob(['a'.repeat(10)], { type: fileType })
          const file = new File([blob], 'test.png', { type: fileType })
          const event = { target: { files: [file] } }

          component.onFileUpload(event as any, LogoRefType.Logo)

          expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'IMAGE.UPLOAD.OK' })
        })

        it('should upload logo - Jpg success', () => {
          const fileType = MimeType.Jpg
          const mockHttpResponse: HttpResponse<Blob> = new HttpResponse({
            body: new Blob([''], { type: fileType }),
            status: 200
          })
          imgServiceSpy.getImage.and.returnValue(of(mockHttpResponse))
          const blob = new Blob(['a'.repeat(10)], { type: fileType })
          const file = new File([blob], 'test.jpg', { type: fileType })
          const event = { target: { files: [file] } }

          component.onFileUpload(event as any, LogoRefType.Logo)

          expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'IMAGE.UPLOAD.OK' })
        })

        it('should upload logo - Jpeg success', () => {
          const fileType = MimeType.Jpeg
          const mockHttpResponse: HttpResponse<Blob> = new HttpResponse({
            body: new Blob([''], { type: fileType }),
            status: 200
          })
          imgServiceSpy.getImage.and.returnValue(of(mockHttpResponse))
          const blob = new Blob(['a'.repeat(10)], { type: fileType })
          const file = new File([blob], 'test.jpeg', { type: fileType })
          const event = { target: { files: [file] } }

          component.onFileUpload(event as any, LogoRefType.Logo)

          expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'IMAGE.UPLOAD.OK' })
        })

        it('should upload logo - Svgxml success', () => {
          const fileType = MimeType.Svgxml
          const mockHttpResponse: HttpResponse<Blob> = new HttpResponse({
            body: new Blob([''], { type: fileType }),
            status: 200
          })
          imgServiceSpy.getImage.and.returnValue(of(mockHttpResponse))
          const blob = new Blob(['a'.repeat(10)], { type: fileType })
          const file = new File([blob], 'test.svg', { type: fileType })
          const event = { target: { files: [file] } }

          component.onFileUpload(event as any, LogoRefType.Logo)

          expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'IMAGE.UPLOAD.OK' })
        })

        it('should upload logo - default success', () => {
          const fileType = undefined
          const mockHttpResponse: HttpResponse<Blob> = new HttpResponse({
            body: new Blob([''], { type: fileType }),
            status: 200
          })
          imgServiceSpy.getImage.and.returnValue(of(mockHttpResponse))
          const blob = new Blob(['a'.repeat(10)], { type: fileType })
          const file = new File([blob], 'test.svg', { type: fileType })
          const event = { target: { files: [file] } }

          component.onFileUpload(event as any, LogoRefType.Logo)

          expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'IMAGE.UPLOAD.OK' })
        })

        it('should upload favicon - png success', () => {
          const mockHttpResponse: HttpResponse<Blob> = new HttpResponse({
            body: new Blob([''], { type: MimeType.Png }),
            status: 200
          })
          imgServiceSpy.getImage.and.returnValue(of(mockHttpResponse))
          const blob = new Blob(['a'.repeat(10)], { type: MimeType.Png })
          const file = new File([blob], 'favicon.png', { type: MimeType.Png })
          const event = { target: { files: [file] } }

          component.onFileUpload(event as any, LogoRefType.Favicon)

          expect(msgServiceSpy.success).toHaveBeenCalledWith({ summaryKey: 'IMAGE.UPLOAD.OK' })
        })

        it('should upload favicon - failed', () => {
          const errorResponse = { status: 400, statusText: 'error on uploading' }
          imgServiceSpy.uploadImage.and.returnValue(throwError(() => errorResponse))
          spyOn(console, 'error')
          const blob = new Blob(['a'.repeat(10)], { type: MimeType.Png })
          const file = new File([blob], 'favicon.png', { type: MimeType.Png })
          const event = { target: { files: [file] } }

          component.onFileUpload(event as any, LogoRefType.Favicon)

          expect(console.error).toHaveBeenCalledWith('uploadImage', errorResponse)
        })
      })
    })
  })
})
