const gulp = require("gulp");
const del = require("del");
const plumber = require("gulp-plumber");
const twig = require("gulp-twig");
const htmlBeautify = require("gulp-html-beautify");
const browserSync = require("browser-sync").create();
const gulpSass = require("gulp-sass")(require("sass"));
const autoprefixer = require("autoprefixer");
const csso = require("gulp-csso");
const rename = require("gulp-rename");
const postcss = require("gulp-postcss");
const gulpEsbuild = require("gulp-esbuild");
const path = require("path");
const fs = require("fs");
const newer = require("gulp-newer");
const through2 = require("through2");
const sharp = require("sharp");

const templatePath = "./public";
const isProd = process.env.NODE_ENV === "production";

const paths = {
    src: {
        json: "./src/**/*.{json,json5}",
        twig: "./src/*.twig",
        styles: "./src/styles/style.scss",
        stylesAll: "./src/styles/**/*.scss",
        images: "./src/images/**/*.{png,jpg,jpeg}",
        scripts: "./src/scripts/index.ts",
        copy: "./src/**/*.{eot,ttf,woff,woff2,svg,ico,css,glb,webm,apng,mp4}",
    },
    dest: {
        json: `${templatePath}/assets/json`,
        images: `${templatePath}/assets/images`,
        copy: `${templatePath}/assets`,
        styles: `${templatePath}/css`,
        scripts: `${templatePath}/js`,
    },
};

gulp.task("json", () => gulp.src(paths.src.json).pipe(gulp.dest(paths.dest.json)));

gulp.task("html", () => {
    const scripts = fs.readdirSync(paths.dest.scripts).filter((f) => f.endsWith(".js"));
    return gulp
        .src(paths.src.twig)
        .pipe(plumber())
        .pipe(twig({ data: { scripts } }))
        .pipe(htmlBeautify({ indentSize: 4 }))
        .pipe(gulp.dest(templatePath));
});

gulp.task("images", () => {
    if (isProd) {
        return gulp
            .src(paths.src.images)
            .pipe(newer(paths.dest.images))
            .pipe(
                through2.obj(async (file, _, cb) => {
                    if (file.isBuffer()) {
                        const ext = path.extname(file.path).toLowerCase();
                        let output;
                        try {
                            if (ext === ".png")
                                output = await sharp(file.contents)
                                    .png({ compressionLevel: 8 })
                                    .toBuffer();
                            else if (ext === ".jpg" || ext === ".jpeg")
                                output = await sharp(file.contents)
                                    .jpeg({ quality: 75, progressive: true })
                                    .toBuffer();
                            else output = file.contents;
                            file.contents = output;
                            cb(null, file);
                        } catch (err) {
                            cb(err, file);
                        }
                    } else cb(null, file);
                }),
            )
            .pipe(gulp.dest(paths.dest.images));
    } else {
        return gulp
            .src(paths.src.images)
            .pipe(newer(paths.dest.images))
            .pipe(gulp.dest(paths.dest.images));
    }
});

gulp.task("copy", () => gulp.src(paths.src.copy).pipe(gulp.dest(paths.dest.copy)));

gulp.task("styles", () => {
    let stream = gulp
        .src(paths.src.styles, { dot: true })
        .pipe(plumber())
        .pipe(gulpSass({ includePaths: ["node_modules"] }));

    if (isProd) {
        stream = stream
            .pipe(postcss([autoprefixer()]))
            .pipe(rename("style.css"))
            .pipe(gulp.dest(paths.dest.styles))
            .pipe(csso())
            .pipe(rename({ suffix: ".min" }))
            .pipe(gulp.dest(paths.dest.styles))
            .pipe(browserSync.stream());
    } else {
        stream = stream
            .pipe(rename("style.css"))
            .pipe(gulp.dest(paths.dest.styles))
            .pipe(browserSync.stream());
    }

    return stream;
});

gulp.task("scripts", () => {
    return gulp
        .src(paths.src.scripts)
        .pipe(
            gulpEsbuild({
                outdir: "js",
                bundle: true,
                minify: isProd,
                jsx: "automatic",
                treeShaking: false,
                sourcemap: !isProd,
                target: "es2020",
                platform: "browser",
                format: "esm",
                splitting: true,
                entryNames: "[name]",
                chunkNames: "chunks/[name]",
                alias: {
                    "three/examples/jsm": require("path").join(
                        __dirname,
                        "node_modules/three/examples/jsm",
                    ),
                },
                loader: {
                    ".js": "jsx",
                },
            }),
        )
        .pipe(gulp.dest(templatePath))
        .pipe(browserSync.stream());
});

gulp.task("clean", () => del(templatePath));

gulp.task("reload", (done) => {
    browserSync.reload();
    done();
});

gulp.task("serve", () => {
    browserSync.init({ server: templatePath });
    gulp.watch(paths.src.json, gulp.series("json"));
    gulp.watch(paths.src.stylesAll, gulp.series("styles"));
    gulp.watch("./src/**/*.twig", gulp.series("html", "reload"));
    gulp.watch("./src/**/*.{ts,tsx}", gulp.series("scripts", "reload"));
    gulp.watch(paths.src.images, gulp.series("images", "reload"));
});

gulp.task("build", gulp.series("clean", "copy", "styles", "images", "scripts", "html"));
gulp.task("start", gulp.series("clean", "copy", "styles", "scripts", "html", "images", "serve"));
