
    } else if (action === "admission") {
      if (!currentUser) {
        throw new Error("আবেদন জমা দিতে আগে Student Account দিয়ে Login করুন।");
      }

      if (admissionStep !== 5) {
        throw new Error("আবেদনের সব ধাপ পূরণ করুন।");
      }

      if (!storage) {
        throw new Error("Firebase Storage চালু নেই। Firebase Console থেকে Storage bucket তৈরি করুন।");
      }

      const photoFile = data.get("photo");
      const marksheetFile = data.get("marksheet");

      if (!photoFile?.size || !marksheetFile?.size) {
        throw new Error("শিক্ষার্থীর ছবি এবং SSC Marksheet/Certificate—দুটি ফাইলই দিতে হবে।");
      }

      const files = [
        photoFile,
        marksheetFile,
        ...Array.from(data.getAll("extraDocs") || [])
      ].filter((file) => file && file.size > 0);

      if (files.some((file) => file.size > 5 * 1024 * 1024)) {
        throw new Error("প্রতিটি ফাইল সর্বোচ্চ 5 MB হতে হবে।");
      }

      for (const file of files) {
        if (!/^image\//.test(file.type) && file.type !== "application/pdf") {
          throw new Error(`“${file.name}” ফাইলটি Image অথবা PDF হতে হবে।`);
        }
      }

      // Course information
      const courseId = String(data.get("courseId") || "").trim();

      const selectedCourseLabel = form
        .querySelector('[name="courseId"] option:checked')
        ?.textContent?.trim() || "";

      const defaultCourse = DEFAULT_COURSES.find(
        (item) => item.id === courseId
      );

      const courseName =
        selectedCourseLabel || defaultCourse?.name || courseId;

      // Upload student documents
      const uploads = {};

      for (let i = 0; i < files.length; i++) {
        const file = files[i];

        const safeName = file.name.replace(
          /[^a-zA-Z0-9._-]/g,
          "_"
        );

        const path =
          `admissions/${currentUser.uid}/${Date.now()}_${i}_${safeName}`;

        try {
          const result = await uploadBytes(
            ref(storage, path),
            file,
            { contentType: file.type }
          );

          uploads[`file${i + 1}`] = {
            path: result.ref.fullPath,
            name: file.name,
            type: file.type
          };

        } catch (uploadError) {
          console.error(
            "Admission document upload failed",
            uploadError
          );

          if (uploadError?.code === "storage/unauthorized") {
            throw new Error(
              "ডকুমেন্ট Upload অনুমোদিত হয়নি। Firebase Storage Rules পরীক্ষা করুন।"
            );
          }

          if (
            uploadError?.code === "storage/bucket-not-found" ||
            uploadError?.code === "storage/no-default-bucket"
          ) {
            throw new Error(
              "Firebase Storage bucket তৈরি হয়নি। Firebase Console থেকে Storage চালু করুন।"
            );
          }

          throw new Error(
            `ডকুমেন্ট Upload ব্যর্থ: ${uploadError?.message || uploadError}`
          );
        }
      }

      // Create admission application
      const applicationId =
        `ALIF-APP-${new Date().getFullYear()}-${crypto.randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase()}`;

      const studentName = String(
        data.get("studentName") || ""
      ).trim();

      const record = {
        uid: currentUser.uid,
        applicationId,
        studentName,
        name: studentName,

        board: data.get("board"),
        sscRoll: data.get("sscRoll"),
        sscRegistration: data.get("sscRegistration"),
        passingYear: Number(data.get("passingYear")),

        dateOfBirth: data.get("dateOfBirth"),
        fatherName: data.get("fatherName"),
        motherName: data.get("motherName"),
        phone: data.get("phone"),
        gender: data.get("gender"),
        address: data.get("address"),

        courseId,
        courseName,
        shift: data.get("shift"),

        paymentMethod: data.get("paymentMethod"),
        installmentPlan: data.get("installmentPlan"),
        transactionId: String(
          data.get("transactionId") || ""
        ).trim(),

        uploads,
        status: "pending",
        createdAt: serverTimestamp()
      };

      // Save application to Firestore
      try {
        await setDoc(
          doc(db, "applications", applicationId),
          record
        );

      } catch (saveError) {
        console.error(
          "Admission application save failed",
          saveError
        );

        if (saveError?.code === "permission-denied") {
          throw new Error(
            "আবেদন Database-এ Save হয়নি। Firestore Rules-এর /applications create permission পরীক্ষা করুন।"
          );
        }

        throw new Error(
          `আবেদন Save ব্যর্থ: ${saveError?.message || saveError}`
        );
      }

      // Success
      await logActivity(
        "admission_submitted",
        applicationId
      );

      admissionStep = 1;
      form.reset();

      toast(
        `আবেদন জমা হয়েছে। Application ID: ${applicationId}`,
        "success"
      );

      location.hash = "#student/admission";
